import { Renderer } from "@freelensapp/extensions";
import { ResourceMap } from "../components/resource-map";
import { resourceMapKinds, resourceMapLanes } from "../components/resource-map-kinds";
import styles from "./resource-map.module.scss";

const {
  Component: { NamespaceSelectFilter, TabLayout },
} = Renderer;

/** The map from the sources to the workloads, on a Freelens that has the component for it. */
export const FluxCDResourceMapPage = () => (
  <TabLayout>
    <div className={styles.page}>
      <header>
        <h5>FluxCD Resource Map</h5>
        <NamespaceSelectFilter id="resource-map-namespace-select-filter-input" />
      </header>
      {ResourceMap && <ResourceMap kinds={resourceMapKinds} lanes={resourceMapLanes} height="fill" />}
    </div>
  </TabLayout>
);
