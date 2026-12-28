# One picture belonging to one Experience. It arrives as a JPEG already shrunk
# by the browser and is kept as it came — see docs/adr/0002-photo-storage.md.
class Photo < ApplicationRecord
  # shortlist.data.md, Photo: at most 2000 pixels on its longest side.
  LONGEST_SIDE = 2000

  # See ASSUMPTIONS.md, "The largest photo file the API accepts".
  LARGEST_FILE = 5.megabytes

  # Every photo is stored under this name. What the owner's device called the
  # original is theirs and is not kept.
  FILENAME = "photo.jpg".freeze

  # Storage could not take the file, for whatever reason it had.
  NotStored = Class.new(StandardError)

  belongs_to :experience, inverse_of: :photos

  # Ahead of the attachment, which is destroyed with the Photo and takes with it
  # the only way to find the file.
  before_destroy :remember_the_stored_file

  # Not purged by Active Storage, which would do it as background work.
  # shortlist.stack.md has no answer for that category yet.
  has_one_attached :image, dependent: false

  # The picture as it was uploaded, until it is stored.
  attr_reader :file

  # An uploaded file arrives wrapped in what the browser said about it. Only the
  # file itself is of interest.
  def file=(upload)
    @file = upload.respond_to?(:tempfile) ? upload.tempfile : upload
  end

  before_validation :set_added_at, on: :create

  validates :added_at, presence: true
  validate :file_is_a_photo_to_keep, on: :create

  # shortlist.data.md, Invariants: an Experience and its Photos are saved
  # together. Attaching the file the ordinary way uploads it once the rows are
  # already committed, when it is too late for a failed upload to undo them. So
  # it is uploaded here, inside the save: a failure raises and takes the
  # Experience with it, and whatever had been stored by then is deleted.
  before_create :store_the_file
  after_rollback :delete_the_file_just_stored, on: :create

  after_destroy_commit :destroy_the_stored_file

  # shortlist.deployment.md: a photo is shown from where it is stored, through a
  # link the API signs. The link is made afresh each time and is good for one
  # hour, so it is never something to keep.
  def as_json(_options = nil)
    { "id" => id, "url" => image.url }
  end

  private
    def set_added_at
      self.added_at ||= Time.current
    end

    # The browser can be bypassed, so what it promised is checked again here.
    def file_is_a_photo_to_keep
      return errors.add(:image, "must be JPEG files") unless file.respond_to?(:read)
      return errors.add(:image, "must be no larger than 5 MB each") if file.size > LARGEST_FILE

      dimensions = Photos::Jpeg.dimensions(file)

      if dimensions.nil?
        errors.add(:image, "must be JPEG files")
      elsif dimensions.max > LONGEST_SIDE
        errors.add(:image, "must be at most #{LONGEST_SIDE} pixels on the longest side")
      end
    end

    # The key is chosen before the upload rather than read back after it, so an
    # upload that failed half way can still be cleaned up.
    def store_the_file
      @stored_key = ActiveStorage::Blob.generate_unique_secure_token

      self.image = ActiveStorage::Blob.create_and_upload!(
        key: @stored_key, io: file, filename: FILENAME, content_type: "image/jpeg", identify: false
      )
    rescue StandardError => error
      logger.error("Photo file #{@stored_key} was not stored: #{error.message}")
      raise NotStored
    end

    def delete_the_file_just_stored
      return if @stored_key.nil?

      ActiveStorage::Blob.service.delete(@stored_key)
    rescue StandardError => error
      logger.error("Photo file #{@stored_key} was not deleted: #{error.message}")
    end

    def remember_the_stored_file
      @stored_file = image.blob
    end

    # The file first and its row second, so a file that could not be deleted is
    # still on record as one attached to nothing. See ASSUMPTIONS.md, "A stored
    # file that cannot be deleted".
    def destroy_the_stored_file
      return if @stored_file.nil?

      @stored_file.delete
      @stored_file.destroy!
    rescue StandardError => error
      logger.error("Photo file #{@stored_file.key} was not deleted: #{error.message}")
    end
end
