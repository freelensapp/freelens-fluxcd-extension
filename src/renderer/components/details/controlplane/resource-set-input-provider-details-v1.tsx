import { Renderer } from "@freelensapp/extensions";
import * as MobxReact from "mobx-react";
import React from "react";
import { fluxOperatorReconcileAnnotation } from "../../../k8s/fluxcd/controlplane/types";
import { isReconcileDisabled } from "../../../k8s/fluxcd/utils";
import { createEnumFromKeys } from "../../../utils";
import { BadgeBooleanInverted } from "../../badge-boolean-inverted";
import { BadgeSuspended } from "../../badge-suspended";
import { CopyableValue } from "../../copyable-value";
import { SecretRefCertificates } from "../../secret-ref-certificates";
import { YamlDump } from "../../yaml-dump";
import styles from "./resource-set-input-provider-details.module.scss";

import type { ResourceSetInputProvider, Schedule } from "../../../k8s/fluxcd/controlplane/resourcesetinputprovider-v1";

const { observer } = MobxReact;

type LabelSelector = Renderer.K8sApi.LabelSelector;

const {
  Component: {
    Badge,
    DrawerItem,
    DrawerItemLabels,
    DrawerTitle,
    DurationAbsoluteTimestamp,
    Icon,
    LinkToNamespace,
    LinkToSecret,
    LinkToServiceAccount,
    Table,
    TableCell,
    TableHead,
    TableRow,
    WithTooltip,
  },
} = Renderer;

const schedulesSortable = {
  cron: (schedule: Schedule) => schedule.cron,
  timeZone: (schedule: Schedule) => schedule.timeZone || "UTC",
  window: (schedule: Schedule) => schedule.window || "0s",
};

const SchedulesSortableNames = createEnumFromKeys(schedulesSortable);

const schedulesSortByDefault: {
  sortBy: keyof typeof schedulesSortable;
  orderBy: Renderer.Component.TableOrderBy;
} = {
  sortBy: SchedulesSortableNames.cron,
  orderBy: "asc",
};

// An empty label selector, without labels or expressions, matches every
// object, as `namespaceSelector` of a selector does every namespace.
const isEmptyLabelSelector = (selector: LabelSelector) =>
  Object.keys(selector.matchLabels ?? {}).length === 0 && !selector.matchExpressions?.length;

// The Match Labels and Match Expressions items of a label selector, each
// hidden when the selector has none.
const LabelSelectorItems = ({ selector }: { selector: LabelSelector }) => (
  <>
    <DrawerItemLabels
      name="Match Labels"
      labels={selector.matchLabels ?? {}}
      hidden={!selector.matchLabels || Object.keys(selector.matchLabels).length === 0}
    />
    <DrawerItem name="Match Expressions" hidden={!selector.matchExpressions?.length}>
      {selector.matchExpressions?.map((expr) => (
        <div key={Renderer.Util.createReactKey(expr)}>
          <DrawerItem name="Key">{expr.key}</DrawerItem>
          <DrawerItem name="Operator">{expr.operator}</DrawerItem>
          <DrawerItem name="Values" hidden={!expr.values || expr.values.length === 0}>
            {expr.values?.map((value) => (
              <Badge key={value} label={value} />
            ))}
          </DrawerItem>
        </div>
      ))}
    </DrawerItem>
  </>
);

export const ResourceSetInputProviderDetails: React.FC<
  Renderer.Component.KubeObjectDetailsProps<ResourceSetInputProvider>
> = observer((props) => {
  const { object } = props;
  const namespace = object.getNs();

  return (
    <>
      <DrawerItem name="Suspended">
        <BadgeSuspended value={isReconcileDisabled(object, fluxOperatorReconcileAnnotation)} />
      </DrawerItem>
      <DrawerItem name="Reconciliation Interval">
        {object.metadata.annotations?.["fluxcd.controlplane.io/reconcileEvery"] ?? "10m (default)"}
      </DrawerItem>
      <DrawerItem name="Reconciliation Timeout">
        {object.metadata.annotations?.["fluxcd.controlplane.io/reconcileTimeout"] ?? "2m (default)"}
      </DrawerItem>

      <DrawerItem name="Last Handled Reconcile At" hidden={!object.status?.lastHandledReconcileAt}>
        <DurationAbsoluteTimestamp timestamp={object.status?.lastHandledReconcileAt} />
      </DrawerItem>
      <DrawerItem name="Last Handled Force At" hidden={!object.status?.lastHandledForceAt}>
        <DurationAbsoluteTimestamp timestamp={object.status?.lastHandledForceAt} />
      </DrawerItem>

      <DrawerItem name="Last Exported Revision" hidden={!object.status?.lastExportedRevision}>
        <CopyableValue value={object.status?.lastExportedRevision} />
      </DrawerItem>

      <DrawerTitle>Provider Configuration</DrawerTitle>
      <DrawerItem name="Type">{object.spec?.type}</DrawerItem>
      <DrawerItem name="URL" hidden={!object.spec?.url}>
        {object.spec?.url}
      </DrawerItem>
      <DrawerItem name="Service Account" hidden={!object.spec?.serviceAccountName}>
        <LinkToServiceAccount name={object.spec?.serviceAccountName} namespace={namespace} />
      </DrawerItem>
      <DrawerItem name="Secret Reference" hidden={!object.spec?.secretRef}>
        <LinkToSecret name={object.spec?.secretRef?.name} namespace={namespace} />
      </DrawerItem>
      <DrawerItem name="Certificate Secret Reference" hidden={!object.spec?.certSecretRef}>
        <LinkToSecret name={object.spec?.certSecretRef?.name} namespace={namespace} />
      </DrawerItem>
      <DrawerItem
        name="Insecure"
        hidden={
          !object.spec.insecure && object.spec.type !== "ExternalService" && object.spec.type !== "OCIArtifactTag"
        }
      >
        <BadgeBooleanInverted value={object.spec.insecure ?? false} />
      </DrawerItem>

      <SecretRefCertificates secretRef={object.spec.certSecretRef} namespace={namespace} />

      {object.spec.selectors && object.spec.selectors.length > 0 && (
        <div>
          <DrawerTitle>Selectors</DrawerTitle>
          {object.spec.selectors.map((selector, index) => (
            <div key={Renderer.Util.createReactKey(selector)}>
              <div className={styles.title}>
                <Icon small material="list" />
                <span>{index + 1}</span>
              </div>
              <DrawerItem name="Name" hidden={!selector.name}>
                {selector.name}
              </DrawerItem>
              {selector.namespaceSelector ? (
                <DrawerItem name="Namespace Selector">
                  {isEmptyLabelSelector(selector.namespaceSelector) ? (
                    "All namespaces"
                  ) : (
                    <LabelSelectorItems selector={selector.namespaceSelector} />
                  )}
                </DrawerItem>
              ) : (
                <DrawerItem name="Namespace">
                  {selector.namespace === "*" ? (
                    "All namespaces"
                  ) : (
                    <LinkToNamespace namespace={selector.namespace || namespace} />
                  )}
                </DrawerItem>
              )}
              <LabelSelectorItems selector={selector} />
            </div>
          ))}
        </div>
      )}

      {object.spec?.defaultValues && Object.keys(object.spec.defaultValues).length > 0 && (
        <>
          <DrawerTitle>Default Values</DrawerTitle>
          <YamlDump data={object.spec.defaultValues} />
        </>
      )}

      {object.spec?.filter && (
        <>
          <DrawerTitle>Filter Configuration</DrawerTitle>
          <DrawerItem name="Include Branch" hidden={!object.spec.filter.includeBranch}>
            {object.spec.filter.includeBranch}
          </DrawerItem>
          <DrawerItem name="Exclude Branch" hidden={!object.spec.filter.excludeBranch}>
            {object.spec.filter.excludeBranch}
          </DrawerItem>
          <DrawerItem name="Include Tag" hidden={!object.spec.filter.includeTag}>
            {object.spec.filter.includeTag}
          </DrawerItem>
          <DrawerItem name="Exclude Tag" hidden={!object.spec.filter.excludeTag}>
            {object.spec.filter.excludeTag}
          </DrawerItem>
          <DrawerItem name="Include Environment" hidden={!object.spec.filter.includeEnvironment}>
            {object.spec.filter.includeEnvironment}
          </DrawerItem>
          <DrawerItem name="Exclude Environment" hidden={!object.spec.filter.excludeEnvironment}>
            {object.spec.filter.excludeEnvironment}
          </DrawerItem>
          <DrawerItem name="Labels" hidden={!object.spec.filter.labels || object.spec.filter.labels.length === 0}>
            {object.spec.filter.labels?.join(", ")}
          </DrawerItem>
          <DrawerItem name="Limit" hidden={!object.spec.filter.limit}>
            {object.spec.filter.limit}
          </DrawerItem>
          <DrawerItem name="Semver" hidden={!object.spec.filter.semver}>
            {object.spec.filter.semver}
          </DrawerItem>
        </>
      )}

      {object.spec?.skip && (
        <>
          <DrawerTitle>Skip Configuration</DrawerTitle>
          <DrawerItem name="Labels" hidden={!object.spec.skip.labels || object.spec.skip.labels.length === 0}>
            {object.spec.skip.labels?.join(", ")}
          </DrawerItem>
        </>
      )}

      {object.spec?.schedule && object.spec.schedule.length > 0 && (
        <div className={styles.schedules}>
          <DrawerTitle>Schedules</DrawerTitle>
          <Table
            selectable
            tableId="schedules"
            scrollable={false}
            sortable={schedulesSortable}
            sortByDefault={schedulesSortByDefault}
            sortSyncWithUrl={false}
            className={styles.table}
          >
            <TableHead flat sticky={false}>
              <TableCell className="cron" sortBy="cron">
                Cron
              </TableCell>
              <TableCell className="timeZone" sortBy="timeZone">
                Time Zone
              </TableCell>
              <TableCell className="window" sortBy="window">
                Window
              </TableCell>
            </TableHead>
            {object.spec.schedule.map((schedule, index) => (
              <TableRow key={`${schedule.cron}-${index}`} sortItem={schedule} nowrap>
                <TableCell className="cron">
                  <WithTooltip>{schedule.cron}</WithTooltip>
                </TableCell>
                <TableCell className="timeZone">
                  <WithTooltip>{schedule.timeZone || "UTC"}</WithTooltip>
                </TableCell>
                <TableCell className="window">
                  <WithTooltip>{schedule.window || "0s"}</WithTooltip>
                </TableCell>
              </TableRow>
            ))}
          </Table>
        </div>
      )}

      {object.status?.nextSchedule && (
        <>
          <DrawerTitle>Next Schedule</DrawerTitle>
          <DrawerItem name="Cron">{object.status.nextSchedule.cron}</DrawerItem>
          <DrawerItem name="Time Zone">{object.status.nextSchedule.timeZone || "UTC"}</DrawerItem>
          <DrawerItem name="Window">{object.status.nextSchedule.window || "0s"}</DrawerItem>
          <DrawerItem name="When">
            <DurationAbsoluteTimestamp timestamp={object.status.nextSchedule.when} />
          </DrawerItem>
        </>
      )}

      {object.status?.exportedInputs && object.status.exportedInputs.length > 0 && (
        <div className={styles.exportedInputs}>
          <DrawerTitle>Exported Inputs</DrawerTitle>
          {object.status.exportedInputs.map((input, index) => (
            <div key={Renderer.Util.createReactKey(input)}>
              <div className={styles.title}>
                <Icon small material="list" />
                <span>{index + 1}</span>
              </div>
              <DrawerItem name="">
                <YamlDump data={input} />
              </DrawerItem>
            </div>
          ))}
        </div>
      )}
    </>
  );
});
