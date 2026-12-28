module Api
  class ExperiencesController < ApplicationController
    # Reaching an Experience means reaching the Restaurant it happened at
    # first. A restaurant off the list takes its experiences out of reach with
    # it — managing-my-list.scenarios.md, "Taking a restaurant off my list that
    # I have visited" — and this scope is what makes that true without a branch.
    include RestaurantScope
    include PhotoLinks

    # managing-experiences.scenarios.md, "Changing an experience that is not
    # mine": reported as not found, and theirs is unchanged. It answers another
    # owner's experience at a restaurant we both have, and one of my own named
    # under the wrong restaurant, in the same words.
    # Named apart from the restaurant refusal in RestaurantScope rather than
    # shadowing it, so which of the two a reader is looking at is never a
    # question about Ruby constant lookup.
    EXPERIENCE_NOT_FOUND = "No such experience is at that restaurant.".freeze

    # adding-photos-to-an-experience.scenarios.md, "Reaching for a photo that is
    # not mine": reported as not found, and theirs is unchanged.
    PHOTO_NOT_FOUND = "No such photo is on that experience.".freeze

    # adding-photos-to-an-experience.scenarios.md: a failed upload saves nothing.
    # 503 because nothing was wrong with the request, and sending it again is the
    # right thing to do.
    NOT_SAVED = "This was not saved. Try again.".freeze

    rescue_from Photo::NotStored do
      render_error(NOT_SAVED, status: :service_unavailable)
    end

    before_action :authenticate_owner!
    before_action :find_restaurant
    before_action :find_experience, only: [ :update, :destroy ]

    # Most recent first by the day it happened, undated ones last. The order is
    # settled here rather than in the browser, so every reader of this list sees
    # the one order managing-experiences.scenarios.md specifies.
    def index
      render json: my_experiences.most_recent_first.includes(photos: { image_attachment: :blob })
    end

    # An experience needs one of a rating, a note, a date or a photo, and nothing
    # else. All four are optional individually because the reasons to write one
    # down are different — a score, something worth remembering, when it
    # happened, and what it looked like.
    #
    # The owner comes from the scope rather than from the request, so there is no
    # way to record one against somebody else.
    def create
      experience = my_experiences.new

      if save_with_photos(experience)
        render json: experience, status: :created
      else
        render_invalid(experience)
      end
    end

    # An edit overwrites. There is no history of the history, so a corrected
    # rating leaves no trace of what it used to be.
    #
    # The emptiness rule holds here as well as on a recording: checked only at
    # the moment of recording, it is reachable in two steps by anybody who
    # writes a rating and then deletes it. Nothing extra enforces that — the
    # model validates on both, which is the point of putting it there.
    #
    # Locked, so two saves at once cannot each find room for a tenth photo.
    def update
      @experience.with_lock do
        removed = photos_to_remove
        next render_error(PHOTO_NOT_FOUND, status: :not_found) if removed.nil?

        removed.each(&:mark_for_destruction)

        if save_with_photos(@experience)
          render json: @experience
        else
          render_invalid(@experience)
        end
      end
    end

    # "And that experience is gone for good." Destroyed rather than retained,
    # which is the opposite of taking a restaurant off the list: a restaurant is
    # kept because nobody tidying their list intends to destroy years of their
    # own notes, whereas this destroys one note outright and the owner is asked
    # to confirm it first. Recovering a removed experience is out of scope in
    # managing-experiences.scenarios.md because there is nothing left to restore.
    #
    # Removing the last experience takes visited away again. Nothing here does
    # that — visited is derived from the count, so it follows from the row going.
    def destroy
      @experience.destroy!

      head :no_content
    end

    private
      # A Restaurant is shared by every List that holds it, so reaching one is not
      # reaching what everybody wrote about it. Everything here goes through this:
      # the Experiences at that Restaurant which are the asking owner's.
      def my_experiences
        @restaurant.experiences_of(current_owner)
      end

      # An experience of another restaurant's, or of another owner's at this one,
      # cannot be reached by naming it here.
      def find_experience
        @experience = my_experiences.find_by(id: params[:id])

        render_error(EXPERIENCE_NOT_FOUND, status: :not_found) if @experience.nil?
      end

      # shortlist.data.md, Invariants: an Experience and its Photos are saved
      # together, so the new ones are built onto it and it is saved once.
      def save_with_photos(experience)
        Array(photo_params[:photos]).each { |file| experience.photos.build(file: file) }

        experience.update(experience_params)
      end

      # The photos of this experience the request asks to remove, or nil when it
      # names one that is not among them — another owner's, or nobody's.
      def photos_to_remove
        ids = Array(photo_params[:removed_photo_ids]).map(&:to_s).uniq
        found = @experience.photos.load.select { |photo| ids.include?(photo.id.to_s) }

        found if found.size == ids.size
      end

      # What the owner sets, besides the photos. restaurant comes from the path,
      # user from the scope, recorded_at from the model, and nothing sets
      # updated_at.
      #
      # fetch rather than expect: every one is optional on its own, so an
      # experience with nothing in it has to reach the model to be turned away.
      # "It is rejected as empty" names that invariant, not a missing parameter.
      #
      # A request carrying photos is a form rather than JSON, and a form has no
      # null: a cleared note arrives as an empty one and means the same.
      def experience_params
        params.fetch(:experience, {}).permit(:rating, :notes, :occurred_on).tap do |attributes|
          attributes[:notes] = attributes[:notes].presence if attributes.key?(:notes)
        end
      end

      def photo_params
        params.fetch(:experience, {}).permit(photos: [], removed_photo_ids: [])
      end
  end
end
