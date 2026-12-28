require "rails_helper"

# Derived from shortlist.deployment.md: the photo bucket is private, has
# credentials of its own, and is shown through links the API signs, each good
# for one hour. The browser uploads to the API and to nothing else.
RSpec.describe "Where photos are kept" do
  let(:settings) do
    {
      "SHORTLIST_PHOTOS_BUCKET" => "a-photo-bucket",
      "SHORTLIST_PHOTOS_ACCESS_KEY_ID" => "photo-key",
      "SHORTLIST_PHOTOS_SECRET_ACCESS_KEY" => "photo-secret"
    }
  end

  def deployed_storage
    configuration = ActiveSupport::ConfigurationFile.parse(Rails.root.join("config/storage/production.yml"))
    ActiveStorage::Service::Registry.new(configuration).fetch(:tigris)
  end

  def with_environment(values)
    before = ENV.to_h
    ENV.update(values)
    yield
  ensure
    ENV.replace(before)
  end

  it "is the photo bucket, reached with its own credentials rather than the backup bucket's" do
    with_environment(settings.merge("AWS_ACCESS_KEY_ID" => "backup-key", "AWS_SECRET_ACCESS_KEY" => "backup-secret")) do
      expect(deployed_storage.bucket.name).to eq("a-photo-bucket")
      expect(deployed_storage.client.client.config.credentials.access_key_id).to eq("photo-key")
    end
  end

  it "is private, and shown through a signed link good for one hour" do
    with_environment(settings) do
      link = deployed_storage.url("abc", expires_in: ActiveStorage.service_urls_expire_in,
        filename: ActiveStorage::Filename.new("photo.jpg"), content_type: "image/jpeg", disposition: :inline)

      expect(deployed_storage).not_to be_public
      expect(link).to start_with("https://a-photo-bucket.fly.storage.tigris.dev/abc?")
      expect(link).to include("X-Amz-Expires=3600", "X-Amz-Signature=")
    end
  end

  it "is not reached by any upload route Active Storage would draw for itself" do
    paths = Rails.application.routes.routes.map { |route| route.path.spec.to_s }

    expect(paths.grep(/active_storage|direct_uploads/)).to eq([])
  end
end
