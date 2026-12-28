# One occasion of eating at a Restaurant, carrying what the owner thought of it.
# Not a visit, a review, a check-in or an occasion — see shortlist.glossary.md.
class Experience < ApplicationRecord
  # shortlist.data.md, Enumerations: nine values, no zero, and can be empty.
  RATINGS = [ 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5 ].map { |value| BigDecimal(value.to_s) }.freeze

  belongs_to :restaurant
  belongs_to :user

  # shortlist.data.md, Invariants: at most 10 Photos, read in the order they were
  # added, and saved together with the Experience. autosave is what makes it one
  # save: photos marked for removal go, new ones are kept, or nothing changes.
  # Validated below rather than here, so a refusal is about "photos".
  MOST_PHOTOS = 10

  has_many :photos, -> { order(:added_at, :id) },
    inverse_of: :experience, dependent: :destroy, autosave: true, validate: false

  # managing-experiences.scenarios.md, "Reading a restaurant's experiences back":
  # most recent first, by the day it happened. "Where an undated experience sits"
  # puts the ones carrying no date at the end, and "Two experiences on one day,
  # read back" breaks that tie on which was written down later — which settles
  # the order rather than because anybody cares which dinner comes first.
  scope :most_recent_first, -> {
    order(Arel.sql("occurred_on DESC NULLS LAST, recorded_at DESC"))
  }

  before_validation :set_recorded_at, on: :create

  validates :recorded_at, presence: true
  validates :rating, inclusion: { in: RATINGS }, allow_nil: true

  validate :says_something
  validate :holds_no_more_photos_than_it_can
  validate :every_new_photo_can_be_kept
  validate :occurred_on_or_before_the_day_it_was_recorded

  # shortlist.stack.md: no serializer library. Where a response differs from the
  # row, an as_json override on the model.
  #
  # The photos come with it, in the order they were added. The rating is sent as
  # a number: shortlist.data.md holds it as a decimal
  # because half-stars are a number and arithmetic over them stays obvious — but
  # a BigDecimal serializes as the string "4.5", which would hand the frontend a
  # string to parse back into the number the data model already calls it.
  def as_json(options = nil)
    super(options).merge("rating" => rating&.to_f, "photos" => photos.as_json)
  end

  private
    def set_recorded_at
      self.recorded_at ||= Time.current
    end

    # shortlist.data.md, Invariants: an Experience carries at least one of
    # rating, notes, occurred_on or a Photo. All four absent is not an Experience.
    def says_something
      return if rating.present? || notes.present? || occurred_on.present? || remaining_photos.any?

      errors.add(:base, "needs a rating, a note, a date or a photo")
    end

    def holds_no_more_photos_than_it_can
      return if remaining_photos.size <= MOST_PHOTOS

      errors.add(:photos, "cannot number more than #{MOST_PHOTOS} on one experience")
    end

    def every_new_photo_can_be_kept
      photos.select(&:new_record?).reject(&:valid?)
        .flat_map { |photo| photo.errors[:image] }.uniq
        .each { |message| errors.add(:photos, message) }
    end

    # What the Experience will hold once this save is done.
    def remaining_photos
      photos.reject(&:marked_for_destruction?)
    end

    # occurred_on is never later than the day it is recorded. A future date is a
    # typo rather than a booking. It may be earlier than the added_at of the
    # owner's List item for that Restaurant, which is normal and deliberately
    # not checked.
    def occurred_on_or_before_the_day_it_was_recorded
      return if occurred_on.blank? || recorded_at.blank?
      return if occurred_on <= recorded_at.to_date

      errors.add(:occurred_on, "cannot be later than the day it is recorded")
    end
end
