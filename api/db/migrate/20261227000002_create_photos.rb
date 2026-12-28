class CreatePhotos < ActiveRecord::Migration[8.1]
  def change
    create_table :photos do |t|
      # No on_delete, so Postgres refuses to delete an Experience out from under
      # its photos. shortlist.data.md: destroying a Photo destroys its stored
      # file, and a cascade in the database would leave the file behind.
      t.references :experience, null: false, foreign_key: true

      # shortlist.data.md's attribute table names added_at and nothing else. A
      # photo is added or removed, and never changed.
      t.datetime :added_at, null: false
    end
  end
end
