import { Renderer } from "@freelensapp/extensions";
import { CopyableValue } from "./copyable-value";

const {
  Component: { ImageReference },
} = Renderer;

export interface CopyableImageProps {
  /** The full reference, `name:tag` or `name:tag@digest`. */
  image?: string;
}

/**
 * An image as the host shows the one of a container: `name:tag`, with the digest as its tooltip. The icon copies the
 * full reference, as a tooltip cannot be copied.
 */
export const CopyableImage: React.FC<CopyableImageProps> = ({ image }) => {
  if (!image) return null;

  const [reference, digest] = image.split("@");

  return (
    <CopyableValue value={image}>
      <ImageReference reference={reference} digest={digest} />
    </CopyableValue>
  );
};
