require "rails_helper"

# Derived from managing-experiences.scenarios.md, "Changing an experience that is
# not mine", and from shortlist.data.md: a Restaurant is one row shared by every
# List that holds it, and an Experience there belongs to exactly one User.
#
# So the ordinary case is two owners with the same restaurant on both lists, and
# reaching the restaurant is not reaching what somebody else wrote about it.
RSpec.describe "Experiences at a restaurant on two owners' lists" do
  let(:owner) { create(:user) }
  let(:them) { create(:user) }
  let(:lilia) { create(:restaurant, on_the_list_of: owner, name: "Lilia") }

  let!(:mine) { create(:experience, restaurant: lilia, user: owner, notes: "Mine") }
  let!(:theirs) { create(:experience, restaurant: lilia, user: them, rating: 3, notes: "Theirs") }

  before { them.lists.sole.list_items.create!(restaurant: lilia) }

  def path_to(experience = nil)
    [ "/api/restaurants/#{lilia.id}/experiences", experience&.id ].compact.join("/")
  end

  it "shows me mine and not theirs" do
    get path_to, headers: headers_for(owner), as: :json

    expect(response.parsed_body.map { |one| one["notes"] }).to eq([ "Mine" ])
  end

  it "reports theirs as not found when I change it, and leaves it unchanged" do
    patch path_to(theirs), params: { experience: { rating: 5 } }, headers: headers_for(owner), as: :json

    expect(response).to have_http_status(:not_found)
    expect(theirs.reload.rating.to_f).to eq(3.0)
  end

  it "reports theirs as not found when I remove it, and leaves it standing" do
    delete path_to(theirs), headers: headers_for(owner), as: :json

    expect(response).to have_http_status(:not_found)
    expect(Experience.exists?(theirs.id)).to be(true)
  end
end
