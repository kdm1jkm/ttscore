type ClipboardWriter = {
  writeText(text: string): Promise<void>;
};

type HiddenTextArea = {
  remove(): void;
  select(): void;
};

type CopyTextEnvironment = {
  clipboard?: ClipboardWriter;
  createHiddenTextArea(text: string): HiddenTextArea;
  execCopy(): void;
};

export async function copyText(
  text: string,
  environment = browserCopyTextEnvironment(),
) {
  if (environment.clipboard) {
    await environment.clipboard.writeText(text);
    return;
  }

  copyTextWithHiddenTextArea(text, environment);
}

function copyTextWithHiddenTextArea(
  text: string,
  environment: CopyTextEnvironment,
) {
  const textarea = environment.createHiddenTextArea(text);

  try {
    textarea.select();
    environment.execCopy();
  } finally {
    textarea.remove();
  }
}

function browserCopyTextEnvironment(): CopyTextEnvironment {
  return {
    clipboard: navigator.clipboard,
    createHiddenTextArea(text) {
      const textarea = document.createElement("textarea");
      textarea.value = text;
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.append(textarea);

      return textarea;
    },
    execCopy() {
      document.execCommand("copy");
    },
  };
}
