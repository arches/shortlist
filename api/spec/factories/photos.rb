FactoryBot.define do
  factory :photo do
    experience
    file { PhotoHelpers.jpeg }
  end
end
