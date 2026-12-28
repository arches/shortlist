# What a link to a photo on local disk needs and one to Tigris does not: where
# this API is. The browser reached it through the frontend's dev server, whose
# address the API never sees, so the link is a path and the browser fills in the
# rest.
module PhotoLinks
  extend ActiveSupport::Concern

  included do
    before_action { ActiveStorage::Current.url_options = { only_path: true } }
  end
end
