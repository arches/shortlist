module Photos
  # What a JPEG says about itself in its first few segments: that it is one, and
  # how large it is. docs/adr/0002-photo-storage.md has the browser do the
  # converting and the API check what it receives, without any image processing —
  # so this reads the header and never decodes the picture.
  class Jpeg
    START = "\xFF\xD8".b.freeze

    # The segments that carry the dimensions, one per way of encoding a JPEG.
    # C4, C8 and CC fall in the same range and mean something else.
    FRAMES = ((0xC0..0xCF).to_a - [ 0xC4, 0xC8, 0xCC ]).freeze

    # Where the compressed picture begins. The dimensions always come first.
    SCAN = 0xDA

    # [ width, height ], or nil for a file that is not a readable JPEG.
    def self.dimensions(io)
      io.rewind
      new(io).dimensions
    ensure
      io.rewind
    end

    def initialize(io)
      @io = io
    end

    def dimensions
      return unless read(2) == START

      while (marker = next_marker)
        return if marker == SCAN

        length = read(2)&.unpack1("n")
        return if length.nil? || length < 2
        return frame_dimensions if FRAMES.include?(marker)

        @io.seek(length - 2, IO::SEEK_CUR)
      end
    end

    private
      def read(count)
        bytes = @io.read(count)
        bytes.b if bytes&.bytesize == count
      end

      # A marker is FF and then its code. Any number of extra FFs may pad it.
      def next_marker
        return unless read(1) == "\xFF".b

        byte = read(1)
        byte = read(1) while byte == "\xFF".b
        byte&.ord
      end

      def frame_dimensions
        _precision, height, width = read(5)&.unpack("Cnn")
        [ width, height ] if width&.positive? && height&.positive?
      end
  end
end
