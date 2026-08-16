import { useEffect, useId, useRef, useState } from "react";

let mermaidModulePromise;

const loadMermaid = () => {
  if (!mermaidModulePromise) {
    mermaidModulePromise = import("mermaid").then(({ default: mermaid }) => {
      mermaid.initialize({
        startOnLoad: false,
        securityLevel: "strict",
        theme: "base",
        fontFamily: "Inter, sans-serif",
        themeVariables: {
          primaryColor: "#fff7ed",
          primaryTextColor: "#0f172a",
          primaryBorderColor: "#fb923c",
          lineColor: "#94a3b8",
          secondaryColor: "#f8fafc",
          tertiaryColor: "#ffffff",
          clusterBkg: "#fafaf9",
          clusterBorder: "#e7e5e4",
          edgeLabelBackground: "#ffffff",
          fontSize: "13px"
        }
      });
      mermaid.setParseErrorHandler(() => {});
      return mermaid;
    });
  }
  return mermaidModulePromise;
};

export default function MermaidDiagram({ chart }) {
  const reactId = useId();
  const renderHostRef = useRef(null);
  const [svg, setSvg] = useState("");
  const [error, setError] = useState("");

  const removeGlobalErrorArtifacts = () => {
    Array.from(document.body.children).forEach((element) => {
      if (element.id === "root") return;
      const text = element.textContent || "";
      if (text.includes("Syntax error in text") && text.includes("mermaid version")) element.remove();
    });
  };

  useEffect(() => {
    let active = true;
    const diagramId = `devlens-diagram-${reactId.replace(/[^a-zA-Z0-9-]/g, "")}`;

    setSvg("");
    setError("");
    removeGlobalErrorArtifacts();
    loadMermaid()
      .then(async (mermaid) => {
        const parsed = await mermaid.parse(chart.trim(), { suppressErrors: true });
        if (!parsed) throw new Error("Invalid Mermaid syntax");
        return mermaid.render(diagramId, chart.trim(), renderHostRef.current);
      })
      .then(({ svg: renderedSvg }) => {
        if (active) setSvg(renderedSvg);
      })
      .catch(() => {
        if (renderHostRef.current) renderHostRef.current.innerHTML = "";
        removeGlobalErrorArtifacts();
        if (active) setError("This generated diagram contains invalid Mermaid syntax. Regenerate the document to repair it.");
      });

    return () => {
      active = false;
    };
  }, [chart, reactId]);

  if (error) {
    return (
      <>
        <div ref={renderHostRef} className="fixed h-0 w-0 overflow-hidden opacity-0" aria-hidden="true" />
        <div className="my-5 rounded-xl border border-amber-200 bg-amber-50 p-4">
          <p className="text-xs font-medium text-amber-800">{error}</p>
          <pre className="mt-3 max-h-64 overflow-auto whitespace-pre-wrap rounded-lg bg-white p-3 text-[11px] leading-5 text-slate-500">
            <code>{chart}</code>
          </pre>
        </div>
      </>
    );
  }

  if (!svg) {
    return (
      <>
        <div ref={renderHostRef} className="fixed h-0 w-0 overflow-hidden opacity-0" aria-hidden="true" />
        <div className="my-5 flex h-48 items-center justify-center rounded-xl border border-stone-200 bg-stone-50 text-xs text-slate-400">
          Rendering architecture diagram…
        </div>
      </>
    );
  }

  return (
    <div
      className="mermaid-diagram my-5 max-w-full overflow-x-auto rounded-xl border border-stone-200 bg-white p-3 sm:p-5"
      role="img"
      aria-label="Generated repository architecture diagram"
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}
