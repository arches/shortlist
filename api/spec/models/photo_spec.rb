require "rails_helper"

# Derived from shortlist.data.md: the Photo attribute table, the invariants that
# name a Photo, and Ownership. What the API has to check for itself comes from
# docs/adr/0002-photo-storage.md.
RSpec.describe Photo do
  let(:owner) { create(:user) }
  let(:experience) { create(:experience, restaurant: create(:restaurant), user: owner) }

  def photo(**attributes)
    build(:photo, experience: experience, **attributes)
  end

  describe "required attributes" do
    it "rejects a Photo with no Experience" do
      expect(build(:photo, experience: nil)).not_to be_valid
    end

    it "rejects a Photo with no picture" do
      expect(photo(file: nil)).not_to be_valid
    end

    it "is added when the owner saves it" do
      freeze_time do
        expect(create(:photo, experience: experience).added_at).to eq(Time.current)
      end
    end
  end

  describe "the picture" do
    it "is a JPEG at most 2000 pixels on its longest side" do
      expect(photo(file: jpeg(width: 2000, height: 1500))).to be_valid
      expect(photo(file: jpeg(width: 1500, height: 2000))).to be_valid
    end

    it "is rejected when either side is longer" do
      expect(photo(file: jpeg(width: 2001, height: 1500))).not_to be_valid
      expect(photo(file: jpeg(width: 1500, height: 2001))).not_to be_valid
    end

    it "is rejected when it is some other kind of file" do
      expect(photo(file: StringIO.new("%PDF-1.7 a menu"))).not_to be_valid
    end

    it "is rejected when it is cut off before it says how large it is" do
      expect(photo(file: StringIO.new(jpeg.read(12)))).not_to be_valid
    end

    it "is rejected when the file is larger than 5 MB" do
      expect(photo(file: jpeg(padding: 5.megabytes))).not_to be_valid
    end

    it "is stored as it came" do
      kept = create(:photo, experience: experience)

      expect(kept.reload.image.download).to eq(jpeg.read)
      expect(kept.image.content_type).to eq("image/jpeg")
    end
  end

  # shortlist.data.md, Identity: the same picture can be added twice, and is two
  # Photos.
  it "can be the same picture twice" do
    create_list(:photo, 2, experience: experience)

    expect(experience.reload.photos.size).to eq(2)
    expect(stored_files.size).to eq(2)
  end

  # shortlist.data.md, Invariants: either all of a change is kept or none of it.
  describe "an upload that fails" do
    it "keeps nothing: no Experience, no Photos and no files" do
      new_experience = build(:experience, restaurant: experience.restaurant, user: experience.user)
      2.times { new_experience.photos.build(file: jpeg) }

      uploads = 0
      allow(ActiveStorage::Blob.service).to receive(:upload).and_wrap_original do |upload, *arguments, **options|
        raise Errno::ECONNRESET if (uploads += 1) == 2

        upload.call(*arguments, **options)
      end

      expect { new_experience.save }.to raise_error(Errno::ECONNRESET)
      expect(uploads).to eq(2)
      expect(Experience.where.not(id: experience.id)).to be_empty
      expect(described_class.count).to eq(0)
      expect(ActiveStorage::Blob.count).to eq(0)
      expect(stored_files).to be_empty
    end
  end

  # shortlist.data.md, Ownership.
  describe "destroying" do
    before { create(:photo, experience: experience) }

    it "destroys the stored file" do
      expect { experience.reload.photos.sole.destroy! }.to change { stored_files.size }.from(1).to(0)
      expect(ActiveStorage::Blob.count).to eq(0)
    end

    it "happens with its Experience" do
      experience.reload.destroy!

      expect(described_class.count).to eq(0)
      expect(stored_files).to be_empty
    end

    it "happens with the User" do
      experience.user.reload.destroy!

      expect(described_class.count).to eq(0)
      expect(stored_files).to be_empty
    end

    it "stands when the file cannot be deleted, and leaves it on record" do
      allow(ActiveStorage::Blob.service).to receive(:delete).and_raise(Errno::ECONNRESET)

      experience.reload.photos.sole.destroy!

      expect(described_class.count).to eq(0)
      expect(ActiveStorage::Blob.unattached.count).to eq(1)
    end
  end
end
