import React, { useState } from "react";
import { Folder, FileText, Save, CheckCircle, Download, FileUp, Terminal, Clipboard } from "lucide-react";
import { AgentFile } from "../types";

interface CodeViewerProps {
  files: AgentFile[];
  onSaveFile: (filename: string, content: string) => Promise<void>;
  isSaving: boolean;
}

export default function CodeViewer({ files, onSaveFile, isSaving }: CodeViewerProps) {
  const [selectedFile, setSelectedFile] = useState<string>("core.py");
  const [editorContent, setEditorContent] = useState<string>("");
  const [modified, setModified] = useState<boolean>(false);
  const [copied, setCopied] = useState<boolean>(false);

  const activeFile = files.find((f) => f.filename === selectedFile);

  // Sync editor on initial load or file switch
  React.useEffect(() => {
    if (activeFile) {
      setEditorContent(activeFile.content);
      setModified(false);
    }
  }, [selectedFile, files]);

  const handleTextChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setEditorContent(e.target.value);
    setModified(e.target.value !== activeFile?.content);
  };

  const handleSave = async () => {
    await onSaveFile(selectedFile, editorContent);
    setModified(false);
  };

  const copyToClipboard = () => {
    navigator.clipboard.writeText(editorContent);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const downloadFile = () => {
    const element = document.createElement("a");
    const file = new Blob([editorContent], { type: "text/plain" });
    element.href = URL.createObjectURL(file);
    element.download = selectedFile;
    document.body.appendChild(element);
    element.click();
    document.body.removeChild(element);
  };

  return (
    <div className="bg-white border border-slate-100 rounded-xl shadow-xs overflow-hidden">
      {/* Header */}
      <div className="bg-slate-50 border-b border-slate-100 p-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Folder className="w-5 h-5 text-indigo-500" />
          <h3 className="font-sans font-semibold text-slate-800 text-sm tracking-tight">
            SCAFFOLD FILES & SOURCE EDITOR
          </h3>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="font-mono text-[10px] bg-slate-200 text-slate-700 px-2 py-0.5 rounded">
            workspace: /agent
          </span>
        </div>
      </div>

      <div className="grid grid-cols-12 h-[560px]">
        {/* File Explorer Sidebar */}
        <div className="col-span-3 border-r border-slate-100 bg-slate-50/50 p-3 flex flex-col gap-1.5 overflow-y-auto">
          <span className="text-[10px] font-bold text-slate-400 px-2 py-1 uppercase tracking-wider">
            Scaffold Files
          </span>
          {files.map((file) => {
            const isSelected = file.filename === selectedFile;
            return (
              <button
                key={file.filename}
                onClick={() => setSelectedFile(file.filename)}
                className={`w-full flex items-center gap-2.5 px-3 py-2 text-left rounded-md transition-all ${
                  isSelected
                    ? "bg-indigo-50 text-indigo-700 shadow-3xs"
                    : "text-slate-600 hover:bg-slate-100/70 hover:text-slate-900"
                }`}
              >
                <FileText className={`w-4 h-4 ${isSelected ? "text-indigo-600" : "text-slate-400"}`} />
                <span className="font-mono text-xs truncate">{file.filename}</span>
                {file.filename === "main.py" && (
                  <span className="ml-auto w-1.5 h-1.5 rounded-full bg-emerald-500" title="Main Entry" />
                )}
              </button>
            );
          })}
          
          <div className="mt-auto border-t border-slate-100 pt-3 px-2">
            <span className="text-[9px] text-slate-400 block font-semibold mb-1">LOCAL LAUNCH SETUP:</span>
            <div className="bg-slate-950 p-2 rounded text-[9px] font-mono text-slate-400 select-all overflow-x-auto whitespace-pre">
              python3 agent/main.py \<br />
              &nbsp;&nbsp;--goal "Research lunar coordinates"
            </div>
          </div>
        </div>

        {/* Editor Main Window */}
        <div className="col-span-9 flex flex-col bg-slate-950">
          {/* Editor Controls Bar */}
          <div className="flex items-center justify-between px-4 py-2 border-b border-slate-800 bg-slate-900">
            <div className="flex items-center gap-2">
              <span className="text-xs font-mono text-slate-300 font-semibold">{selectedFile}</span>
              {modified && (
                <span className="text-[10px] bg-amber-500/15 border border-amber-500/30 text-amber-400 px-2 py-0.5 rounded-sm">
                  edited
                </span>
              )}
            </div>
            
            <div className="flex items-center gap-2">
              <button
                onClick={copyToClipboard}
                className="flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-sans font-medium rounded text-slate-300 hover:bg-slate-800 transition"
                title="Copy to Clipboard"
              >
                <Clipboard className="w-3.5 h-3.5" />
                {copied ? "Copied" : "Copy"}
              </button>
              <button
                onClick={downloadFile}
                className="flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-sans font-medium rounded text-slate-300 hover:bg-slate-800 transition"
                title="Download this file"
              >
                <Download className="w-3.5 h-3.5" />
                Download
              </button>
              <button
                onClick={handleSave}
                disabled={!modified || isSaving}
                className={`flex items-center gap-1.5 px-3 py-1 text-[11px] font-sans font-semibold rounded shadow-xs transition-all ${
                  modified
                    ? "bg-emerald-500 hover:bg-emerald-600 text-white cursor-pointer"
                    : "bg-slate-800 text-slate-500 cursor-not-allowed"
                }`}
              >
                <Save className="w-3.5 h-3.5" />
                {isSaving ? "Saving..." : "Save Module"}
              </button>
            </div>
          </div>

          {/* Text Editor Container */}
          <div className="flex-1 relative">
            <textarea
              value={editorContent}
              onChange={handleTextChange}
              spellCheck={false}
              className="absolute inset-0 w-full h-full bg-slate-950 text-slate-300 font-mono text-xs p-5 focus:outline-none resize-none leading-relaxed overflow-y-auto overflow-x-auto select-text"
              style={{ tabSize: 4 }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
