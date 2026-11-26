import React from 'react';

interface ErrorBoundaryState {
  error: Error | null;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('Форма: непредвиденная ошибка интерфейса', error, info.componentStack);
  }

  render() {
    if (this.state.error) {
      return (
        <div className="fatal-screen" role="alert">
          <div>
            <h1>Интерфейс остановился</h1>
            <p>Ваш текст программы сохранён локально. Перезапустите окно или перезагрузите страницу — работа восстановится.</p>
            <pre>{this.state.error.message}</pre>
            <button type="button" onClick={() => window.location.reload()}>Перезагрузить</button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
