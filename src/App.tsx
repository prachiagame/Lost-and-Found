import { useState, useEffect, useCallback, useRef } from 'react';
import { LoginView } from './components/LoginView';
import { StudentView } from './components/StudentView';
import { AdminPanel } from './components/AdminPanel';
import { ToastStack } from './components/Toast';
import { Item, ToastMessage } from './types';

const STUDENT_SESSION_KEY = 'campus_lf_student_id';

function parseHash(): { admin: boolean; itemId: string | null } {
  const hash = window.location.hash || '';
  if (hash === '#admin') {
    return { admin: true, itemId: null };
  }
  if (hash.startsWith('#item-')) {
    const raw = hash.slice('#item-'.length);
    try {
      return { admin: false, itemId: raw ? decodeURIComponent(raw) : null };
    } catch {
      return { admin: false, itemId: raw || null };
    }
  }
  return { admin: false, itemId: null };
}

export default function App() {
  const [studentId, setStudentId] = useState<string>(() => {
    try {
      return sessionStorage.getItem(STUDENT_SESSION_KEY) || '';
    } catch {
      return '';
    }
  });

  // Admin key stays in memory only — never written to sessionStorage or localStorage
  const [adminKey, setAdminKey] = useState<string>('');
  const [adminItems, setAdminItems] = useState<Item[]>([]);

  const [hashState, setHashState] = useState(() => parseHash());
  const [pendingDeepLinkId, setPendingDeepLinkId] = useState<string | null>(() => parseHash().itemId);
  const [isOffline, setIsOffline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );

  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const toastSeqRef = useRef(0);

  const pushToast = useCallback((text: string, tone: 'info' | 'success' | 'error' = 'info') => {
    const id = ++toastSeqRef.current;
    setToasts((prev) => [...prev.slice(-2), { id, text, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  useEffect(() => {
    const handleHashChange = () => {
      const parsed = parseHash();
      setHashState(parsed);
      if (parsed.itemId) {
        setPendingDeepLinkId(parsed.itemId);
      }
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  useEffect(() => {
    const handleOnline = () => {
      setIsOffline(false);
      pushToast('Back online.', 'success');
    };
    const handleOffline = () => {
      setIsOffline(true);
      pushToast('You are offline.', 'error');
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [pushToast]);

  const handleStudentLogin = (sid: string) => {
    setStudentId(sid);
    try {
      sessionStorage.setItem(STUDENT_SESSION_KEY, sid);
    } catch {
      // sessionStorage unavailable
    }
    setAdminKey('');
    setAdminItems([]);
    if (window.location.hash === '#admin') {
      window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`);
      setHashState({ admin: false, itemId: pendingDeepLinkId });
    }
  };

  const handleAdminLogin = (key: string, items: Item[]) => {
    setAdminKey(key);
    setAdminItems(items);
  };

  const handleStudentLogout = () => {
    setStudentId('');
    try {
      sessionStorage.removeItem(STUDENT_SESSION_KEY);
    } catch {
      // ignore
    }
    pushToast('Signed out.', 'info');
  };

  const handleAdminLogout = () => {
    setAdminKey('');
    setAdminItems([]);
    if (window.location.hash === '#admin') {
      window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`);
      setHashState({ admin: false, itemId: null });
    }
    pushToast('Signed out of Admin Panel.', 'info');
  };

  const handleCancelAdminRoute = () => {
    if (window.location.hash === '#admin') {
      window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`);
    }
    setHashState((prev) => ({ ...prev, admin: false }));
  };

  const clearDeepLink = useCallback(() => {
    setPendingDeepLinkId(null);
  }, []);

  let content = (
    <LoginView
      initialAdminMode={hashState.admin}
      isOffline={isOffline}
      hasPendingDeepLink={Boolean(pendingDeepLinkId)}
      onStudentLogin={handleStudentLogin}
      onAdminLogin={handleAdminLogin}
      onCancelAdminRoute={handleCancelAdminRoute}
    />
  );

  if (adminKey) {
    content = (
      <AdminPanel
        adminKey={adminKey}
        initialItems={adminItems}
        isOffline={isOffline}
        onLogout={handleAdminLogout}
        onToast={pushToast}
      />
    );
  } else if (studentId && !hashState.admin) {
    content = (
      <StudentView
        studentId={studentId}
        isOffline={isOffline}
        pendingDeepLinkId={pendingDeepLinkId}
        onClearDeepLink={clearDeepLink}
        onLogout={handleStudentLogout}
        onToast={pushToast}
      />
    );
  }

  return (
    <>
      {content}
      <ToastStack toasts={toasts} onDismiss={dismissToast} />
    </>
  );
}
