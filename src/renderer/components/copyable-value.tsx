import { Common, Renderer } from "@freelensapp/extensions";
import styles from "./copyable-value.module.scss";

const {
  Util: { cssNames },
} = Common;

const {
  Component: { CopyToClipboardIcon },
} = Renderer;

export interface CopyableValueProps {
  /** The text that the icon copies, and that is shown when there are no `children`. */
  value?: string;
  /** How the value is shown, when not as its text. */
  children?: React.ReactNode;
  className?: string;
}

/**
 * A value of a details panel with an icon that copies it. Without a value it renders nothing, so that the host's
 * `DrawerItem`, which marks an empty value with a dash, still finds it empty.
 */
export const CopyableValue: React.FC<CopyableValueProps> = ({ value, children, className }) => {
  if (!value) return null;

  return (
    <div className={cssNames(styles.copyableValue, className)}>
      <div className={styles.text}>{children ?? value}</div>
      <CopyToClipboardIcon className={styles.icon} getText={() => value} />
    </div>
  );
};
