import { Component, StrictMode, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./ui/App";
import "@fontsource-variable/stack-sans-headline/wght.css";
import "@fontsource-variable/stack-sans-notch/wght.css";
import "./styles.css";
import "./menu.css";

class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };
  static getDerivedStateFromError = () => ({ failed: true });
  override render() {
    return this.state.failed ? (
      <main className="screen" role="alert">
        Something broke. <button onClick={() => location.reload()}>Reload</button>
      </main>
    ) : this.props.children;
  }
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
);
