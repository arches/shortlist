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

  # Scenario: Reaching for a photo that is not mine
  describe "a photo that is not mine" do
    let(:them) { create(:user) }

    it "is not shown to me at a restaurant we both have" do
      them.lists.sole.list_items.create!(restaurant: lilia)
      create(:photo, experience: create(:experience, restaurant: lilia, user: them))

      expect(read_experiences).to eq([])
      expect(read_experiences(as: them).sole["photos"].size).to eq(1)
    end
  end
end
