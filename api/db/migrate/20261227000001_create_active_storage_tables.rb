# shortlist.stack.md: photos go through Active Storage, and these are the two
# tables it keeps its own account of them in. Its third holds resized copies,
# which Shortlist never makes: a photo arrives already shrunk.
class CreateActiveStorageTables < ActiveRecord::Migration[8.1]
  def change
    create_table :active_storage_blobs do |t|
      t.string :key, null: false, index: { unique: true }
      t.string :filename, null: false
      t.string :content_type
      t.text :metadata
      t.string :service_name, null: false
      t.bigint :byte_size, null: false
      t.string :checksum
      t.datetime :created_at, null: false
    end

    create_table :active_storage_attachments do |t|
      t.string :name, null: false
      t.references :record, null: false, polymorphic: true, index: false
      t.references :blob, null: false, foreign_key: { to_table: :active_storage_blobs }
      t.datetime :created_at, null: false

      t.index [ :record_type, :record_id, :name, :blob_id ],
        name: :index_active_storage_attachments_uniqueness, unique: true
    end
  end
end
