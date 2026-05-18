"use client";

import { Component, ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { AlertTriangle } from "lucide-react";

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
}

interface State {
  hasError: boolean;
  error?: Error;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  render() {
    if (this.state.hasError) {
      return (
        this.props.fallback || (
          <div className="flex flex-col items-center justify-center py-16 animate-fade-in">
            <AlertTriangle className="w-12 h-12 text-destructive mb-4" />
            <h3 className="text-lg font-medium mb-1">出现错误</h3>
            <p className="text-sm text-muted-foreground mb-4">
              {this.state.error?.message || "发生未知错误"}
            </p>
            <Button
              onClick={() => this.setState({ hasError: false })}
              variant="outline"
            >
              重试
            </Button>
          </div>
        )
      );
    }
    return this.props.children;
  }
}
