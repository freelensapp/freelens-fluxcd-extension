import { Renderer } from "@freelensapp/extensions";
import { observer } from "mobx-react";
import styles from "./load-errors.module.scss";

const {
  Component: { Icon, WithTooltip },
} = Renderer;

/**
 * The text of an error of `KubeObjectStore.loadErrors`, with that of its `cause`, which says what was refused, as the
 * host words it in the header of its lists. The cause of a refused request is no `Error`: a Kubernetes `Status`, with
 * a `message`, or a `JsonApiErrorParsed`, whose `toString()` gives the messages of the response.
 */
export function getLoadErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.cause ? `${error.message}: ${getLoadErrorMessage(error.cause)}` : error.message;
  }

  if (typeof error === "object" && error !== null && "message" in error && typeof error.message === "string") {
    return error.message;
  }

  return String(error);
}

export interface LoadErrorsProps {
  /** What was loaded, each with its store, whose `loadErrors` are those of its last load. */
  sources: { title: string; store: Pick<Renderer.K8sApi.KubeObjectStore, "loadErrors"> }[];
}

/**
 * A warning that names each source with a list that could not be loaded, in part or whole, with the errors in its
 * tooltip, and nothing when all of them are loaded. An observer of its own, as `loadErrors` is observable.
 */
export const LoadErrors = observer(({ sources }: LoadErrorsProps) => {
  const failed = sources.filter(({ store }) => store.loadErrors.length > 0);

  if (failed.length === 0) return null;

  return (
    <div className={styles.loadErrors} role="alert">
      <Icon material="warning" className={styles.icon} />
      <span>Could not be loaded, and may be missing or incomplete:</span>
      {failed.map(({ title, store }) => (
        <WithTooltip
          key={title}
          tooltip={
            <>
              {[...new Set(store.loadErrors.map(getLoadErrorMessage))].map((message) => (
                <p key={message}>{message}</p>
              ))}
            </>
          }
        >
          <span className={styles.source}>{title}</span>
        </WithTooltip>
      ))}
    </div>
  );
});
