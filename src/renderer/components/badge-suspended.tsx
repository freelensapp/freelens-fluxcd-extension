import { BadgeBooleanInverted } from "./badge-boolean-inverted";

export interface BadgeSuspendedProps {
  value?: boolean;
}

/**
 * Whether an object is suspended, as the `SUSPENDED` column of the `flux` CLI says it: `True` or `False`, and `-`
 * without a value.
 */
export const BadgeSuspended = ({ value }: BadgeSuspendedProps) => <BadgeBooleanInverted value={value} />;
