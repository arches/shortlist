require "rails_helper"

# Derived from adding-photos-to-an-experience.scenarios.md. Background: I am
# signed in as the owner of my list, and "Lilia" is on my list.
RSpec.describe "Photos on an experience" do
  let(:owner) { create(:user) }
  let(:lilia) { create(:restaurant, on_the_list_of: owner, name: "Lilia") }
  let(:experience) { create(:experience, restaurant: lilia, user: owner, rating: 4.5) }

  def path_to(experience = nil)
    [ "/api/restaurants/#{lilia.id}/experiences", experience&.id ].compact.join("/")
  end

  def read_experiences(as: owner)
    get path_to, headers: headers_for(as)
    response.parsed_body
  end

  describe "reading them back" do
    it "gives an experience's photos in the order they were added" do
      tiramisu = create(:photo, experience: experience, added_at: 1.minute.ago)
      mafaldini = create(:photo, experience: experience, added_at: 2.minutes.ago)

      expect(read_experiences.sole["photos"].map { |photo| photo["id"] })
        .to eq([ mafaldini.id, tiramisu.id ])
    end

    it "gives none for an experience without any" do
      experience

      expect(read_experiences.sole["photos"]).to eq([])
    end

    # shortlist.deployment.md: links the API signs, each good for one hour.
    it "gives each a link that shows the photo, and stops after an hour" do
      create(:photo, experience: experience, file: jpeg(width: 640, height: 480))
      link = read_experiences.sole["photos"].sole["url"]

      travel 59.minutes
      get link
      expect(response).to have_http_status(:ok)
      expect(response.media_type).to eq("image/jpeg")
      expect(response.body.b).to eq(jpeg(width: 640, height: 480).read)

      travel 2.minutes
      get link
      expect(response).to have_http_status(:not_found)
    end

    it "gives a link nobody can alter to reach another photo" do
      create(:photo, experience: experience)
      link = read_experiences.sole["photos"].sole["url"]

      get link.sub("photo-files/", "photo-files/x")

      expect(response).to have_http_status(:not_found)
    end
  end

  def record(attributes)
    post path_to, params: { experience: attributes }, headers: headers_for(owner)
  end

  def change(attributes)
    patch path_to(experience), params: { experience: attributes }, headers: headers_for(owner)
  end

  def sizes_of(photos)
    photos.map { |photo| Photo.find(photo["id"]).image.open { |file| Photos::Jpeg.dimensions(file) } }
  end

  describe "recording an experience" do
    # Scenario: Recording an experience with photos
    it "keeps its photos in the order they were added" do
      record(rating: 4.5, photos: [ uploaded(jpeg(width: 100)), uploaded(jpeg(width: 200)) ])

      expect(response).to have_http_status(:created)
      expect(response.parsed_body["rating"]).to eq(4.5)
      expect(sizes_of(response.parsed_body["photos"]).map(&:first)).to eq([ 100, 200 ])
      expect(sizes_of(read_experiences.sole["photos"]).map(&:first)).to eq([ 100, 200 ])
    end

    # Scenario: Recording photos and nothing else. A form sends a field left
    # alone as an empty one.
    it "takes a photo and nothing else" do
      record(rating: "", notes: "", occurred_on: "", photos: [ uploaded(jpeg) ])

      expect(response).to have_http_status(:created)
      expect(response.parsed_body).to include("rating" => nil, "notes" => nil, "occurred_on" => nil)
      expect(lilia.visited_by?(owner)).to be(true)
    end

    it "refuses more than ten photos and records nothing" do
      record(rating: 4.5, photos: Array.new(11) { uploaded(jpeg) })

      expect(response).to have_http_status(:unprocessable_content)
      expect(response.parsed_body["errors"]["photos"]).to be_present
      expect(Experience.count).to eq(0)
      expect(stored_files).to be_empty
    end

    it "refuses a file that is not a photo, whatever it says it is" do
      record(rating: 4.5, photos: [ uploaded(StringIO.new("%PDF-1.7 a menu")) ])

      expect(response).to have_http_status(:unprocessable_content)
      expect(Experience.count).to eq(0)
    end

    it "refuses a photo that is not a file at all" do
      record(rating: 4.5, photos: [ "mafaldini" ])

      expect(response).to have_http_status(:unprocessable_content)
      expect(Experience.count).to eq(0)
    end

    # Scenario: Losing my connection while saving
    it "records nothing when a photo cannot be stored, and says it was not saved" do
      allow(ActiveStorage::Blob.service).to receive(:upload).and_raise(Errno::ECONNRESET)

      record(rating: 4.5, photos: [ uploaded(jpeg), uploaded(jpeg) ])

      expect(response).to have_http_status(:service_unavailable)
      expect(response.parsed_body["error"]).to eq("This was not saved. Try again.")
      expect(Experience.count).to eq(0)
    end
  end

  # Scenario: Changing which photos an experience has
  describe "changing which photos an experience has" do
    let!(:mafaldini) { create(:photo, experience: experience, file: jpeg(width: 100), added_at: 2.minutes.ago) }
    let!(:tiramisu) { create(:photo, experience: experience, file: jpeg(width: 200), added_at: 1.minute.ago) }

    it "removes one and adds another, and the removed one is gone for good" do
      change(removed_photo_ids: [ tiramisu.id ], photos: [ uploaded(jpeg(width: 300)) ])

      expect(response).to have_http_status(:ok)
      expect(sizes_of(response.parsed_body["photos"]).map(&:first)).to eq([ 100, 300 ])
      expect(Photo.exists?(tiramisu.id)).to be(false)
      expect(stored_files).not_to include(tiramisu.image.key)
      expect(stored_files.size).to eq(2)
    end

    it "leaves the photos alone when it says nothing about them" do
      change(rating: 5)

      expect(response.parsed_body["photos"].size).to eq(2)
    end

    it "changes nothing when a new photo cannot be stored" do
      allow(ActiveStorage::Blob.service).to receive(:upload).and_raise(Errno::ECONNRESET)

      change(rating: 1, removed_photo_ids: [ tiramisu.id ], photos: [ uploaded(jpeg) ])

      expect(response).to have_http_status(:service_unavailable)
      expect(experience.reload.rating.to_f).to eq(4.5)
      expect(experience.photos).to eq([ mafaldini, tiramisu ])
      expect(stored_files.size).to eq(2)
    end

    it "refuses to remove the last thing an experience says" do
      change(rating: "", notes: "", occurred_on: "", removed_photo_ids: [ mafaldini.id, tiramisu.id ])

      expect(response).to have_http_status(:unprocessable_content)
      expect(stored_files.size).to eq(2)
    end
  end

  # Scenario: Removing an experience that has photos
  it "removes an experience's photos with it" do
    create(:photo, experience: experience)

    delete path_to(experience), headers: headers_for(owner)

    expect(response).to have_http_status(:no_content)
    expect(Photo.count).to eq(0)
    expect(stored_files).to be_empty
  end

  # Scenario: Reaching for a photo that is not mine
  describe "a photo that is not mine" do
    let(:them) { create(:user) }

    it "is not shown to me at a restaurant we both have" do
      them.lists.sole.list_items.create!(restaurant: lilia)
      create(:photo, experience: create(:experience, restaurant: lilia, user: them))

      expect(read_experiences).to eq([])
      expect(read_experiences(as: them).sole["photos"].size).to eq(1)
    end

    it "is reported as not found when I remove it, and nothing changes" do
      theirs = create(:photo, experience: create(:experience, restaurant: lilia, user: them))

      change(rating: 1, removed_photo_ids: [ theirs.id ])

      expect(response).to have_http_status(:not_found)
      expect(Photo.exists?(theirs.id)).to be(true)
      expect(stored_files.size).to eq(1)
      expect(experience.reload.rating.to_f).to eq(4.5)
    end
  end
end
