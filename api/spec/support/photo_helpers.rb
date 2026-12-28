# A JPEG as far as its header goes, which is as far as the API reads one. The
# picture itself is missing, so the suite carries no image files.
module PhotoHelpers
  module_function

  def jpeg(width: 1500, height: 2000, padding: 0)
    header = [ 0xFFD8, 0xFFE0, 16 ].pack("n3") + "JFIF\0\x01\x01\0\0\x01\0\x01\0\0".b
    frame = [ 0xFFC0, 11, 8, height, width, 1, 1, 0x11, 0 ].pack("nnCnnC4")

    StringIO.new(header + frame + ("\0".b * padding) + [ 0xFFD9 ].pack("n"))
  end

  # The same, as a browser sends it.
  def uploaded(io, name: "photo.jpg", type: "image/jpeg")
    Rack::Test::UploadedFile.new(io, type, original_filename: name)
  end

  # Every stored file, by key. The test environment keeps them on local disk.
  def stored_files
    Dir.glob(File.join(ActiveStorage::Blob.service.root, "**/*")).select { |path| File.file?(path) }
      .map { |path| File.basename(path) }
  end
end

RSpec.configure do |config|
  config.include PhotoHelpers

  # Rows are rolled back after each example and files are not.
  config.after { FileUtils.rm_rf(ActiveStorage::Blob.service.root) }
end
