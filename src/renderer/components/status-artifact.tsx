import { Renderer } from "@freelensapp/extensions";
import * as MobxReact from "mobx-react";
import { CopyableValue } from "./copyable-value";
import { HumanizeBytes } from "./humanizeBytes";
import styles from "./status-artifact.module.scss";

import type { Artifact } from "../k8s/fluxcd/types";

const { observer } = MobxReact;

const {
  Component: { DrawerTitle, DrawerItem, DrawerItemLabels, DurationAbsoluteTimestamp },
} = Renderer;

export interface StatusArtifactProps {
  artifact?: Artifact;
}

export const StatusArtifact: React.FC<StatusArtifactProps> = observer((props) => {
  const { artifact } = props;

  if (!artifact) return null;

  return (
    <div className={styles.artifact}>
      <DrawerTitle>Artifact</DrawerTitle>
      <div key={`${artifact.path}-${artifact.url}`}>
        <DrawerItem name="Path">{artifact.path}</DrawerItem>
        <DrawerItem name="URL">{artifact.url}</DrawerItem>
        <DrawerItem name="Revision" hidden={!artifact.revision}>
          <CopyableValue value={artifact.revision} />
        </DrawerItem>
        <DrawerItem name="Digest" hidden={!artifact.digest}>
          <CopyableValue value={artifact.digest} />
        </DrawerItem>
        <DrawerItem name="Checksum" hidden={!artifact.checksum}>
          <CopyableValue value={artifact.checksum} />
        </DrawerItem>
        <DrawerItem name="Size" hidden={!artifact.size}>
          <HumanizeBytes value={artifact.size} />
        </DrawerItem>
        <DrawerItem name="Last Update Time">
          <DurationAbsoluteTimestamp timestamp={artifact.lastUpdateTime} />
        </DrawerItem>
        <DrawerItemLabels name="Metadata" labels={artifact.metadata ?? {}} hidden={!artifact.metadata} />
      </div>
    </div>
  );
});
