import React from 'react';

class ScreenLoadBoundary extends React.Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return <section role="alert" className="rounded-xl border border-gray-200 bg-white p-4 text-sm">
      <p className="font-semibold">화면을 불러오지 못했어요.</p>
      <p className="mt-2 text-xs text-gray-600">연결 상태를 확인한 뒤 다시 불러와 주세요. 기존 판매의 미저장 수정 내용은 새로고침하면 사라질 수 있어요.</p>
      <button type="button" onClick={() => window.location.reload()} className="mt-3 rounded-lg bg-brand-600 px-4 py-2 font-semibold text-white">앱 다시 불러오기</button>
    </section>;
  }
}

export default function ScreenLoader({ fallback, children }) {
  return <ScreenLoadBoundary><React.Suspense fallback={fallback}>{children}</React.Suspense></ScreenLoadBoundary>;
}
