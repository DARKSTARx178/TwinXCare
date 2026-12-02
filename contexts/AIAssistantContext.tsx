import React, { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';

type AIAssistantContextValue = {
  openRequestId: number | null;
  requestAIAssistant: () => void;
  consumeOpenRequest: (requestId: number) => void;
};

const AIAssistantContext = createContext<AIAssistantContextValue | null>(null);

export function AIAssistantProvider({ children }: { children: React.ReactNode }) {
  const [openRequestId, setOpenRequestId] = useState<number | null>(null);
  const nextRequestId = useRef(0);
  const requestAIAssistant = useCallback(() => {
    nextRequestId.current += 1;
    setOpenRequestId(nextRequestId.current);
  }, []);
  const consumeOpenRequest = useCallback((requestId: number) => {
    setOpenRequestId((currentRequestId) =>
      currentRequestId === requestId ? null : currentRequestId,
    );
  }, []);
  const value = useMemo(
    () => ({ openRequestId, requestAIAssistant, consumeOpenRequest }),
    [openRequestId, requestAIAssistant, consumeOpenRequest],
  );

  return <AIAssistantContext.Provider value={value}>{children}</AIAssistantContext.Provider>;
}

export function useAIAssistant() {
  const context = useContext(AIAssistantContext);
  if (!context) {
    throw new Error('useAIAssistant must be used within AIAssistantProvider');
  }
  return context;
}
