import { contextBridge, ipcRenderer } from "electron";

contextBridge.exposeInMainWorld("companion", {
  getState: () => ipcRenderer.invoke("get-state"),
  reset: () => ipcRenderer.invoke("reset"),
  purge: () => ipcRenderer.invoke("purge"),
  getStamps: () => ipcRenderer.invoke("get-stamps"),
  sealClipboard: (args: unknown) => ipcRenderer.invoke("seal-clipboard", args),
  copyText: (text: string) => ipcRenderer.invoke("copy-text", text),
  openVerify: (url: string) => ipcRenderer.invoke("open-verify", url),
  onState: (fn: (state: unknown) => void) => {
    ipcRenderer.on("state", (_evt, state) => fn(state));
  },
});
