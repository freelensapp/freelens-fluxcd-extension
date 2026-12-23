import { Renderer } from "@freelensapp/extensions";

const {
  Component: { Badge, getBooleanClass, getBooleanText },
} = Renderer;

export interface BadgeBooleanInvertedProps {
  value?: boolean;
}

/**
 * The host's `BadgeBoolean` for a value whose `True` is the state to notice, such as `spec.insecure`: the same text,
 * with the colors inverted, `False` in the color of `True` (success) and `True` in the color of `False` (error). They
 * come from the host, so that the badge follows the theme.
 */
export const BadgeBooleanInverted = ({ value }: BadgeBooleanInvertedProps) => (
  <Badge className={getBooleanClass(value === undefined ? undefined : !value)} label={getBooleanText(value)} />
);
