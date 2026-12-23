import { Renderer } from "@freelensapp/extensions";
import { dump } from "js-yaml";
import * as MobxReact from "mobx-react";
import { defaultYamlDumpOptions, getHeight } from "../utils";
import styles from "./yaml-dump.module.scss";

const { observer } = MobxReact;

const {
  Component: { CopyableMonacoEditor },
} = Renderer;

export function yamlDump(data: any): string {
  return dump(data, defaultYamlDumpOptions).replace(/[\r\n]+$/, "");
}

export interface YamlDumpProps {
  data?: any;
}

export const YamlDump: React.FC<YamlDumpProps> = observer((props) => {
  const { data } = props;

  // A text, such as a patch or a template, is shown and copied as it is: dumped, it would be a YAML block scalar, with
  // a "|" above it and an indentation.
  const dataDump = typeof data === "string" ? data.replace(/[\r\n]+$/, "") : yamlDump(data);

  return (
    <CopyableMonacoEditor
      readOnly
      className={styles.editor}
      style={{
        minHeight: getHeight(dataDump),
      }}
      value={dataDump}
      setInitialHeight
      options={{
        scrollbar: {
          alwaysConsumeMouseWheel: false,
        },
      }}
    />
  );
});
