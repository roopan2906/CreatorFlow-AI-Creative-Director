import { useCallback, useEffect } from "react";
import {
  BrowserRouter,
  Route,
  Routes,
  useLocation,
  useNavigate,
  useParams,
} from "react-router-dom";
import { Welcome } from "./components/chat/Welcome";
import { AppLayout } from "./components/layout/AppLayout";
import { useConversation } from "./hooks/useConversation";
import { useConversationList } from "./hooks/useConversationList";
import { useSettings } from "./hooks/useSettings";
import { ConversationPage } from "./pages/ConversationPage";
import { ExplorePage } from "./pages/ExplorePage";
import { NotFoundPage } from "./pages/NotFoundPage";
import { SettingsPage } from "./pages/SettingsPage";

type ConversationChanged = () => void;

function HomeRoute({ onConversationChanged }: { onConversationChanged: ConversationChanged }) {
  const controller = useConversation(undefined, onConversationChanged);
  return (
    <Welcome
      onSend={controller.sendMessage}
      isSending={controller.sending}
      error={controller.error}
      onDismissError={controller.dismissError}
    />
  );
}

function ConversationRoute({
  onConversationChanged,
}: {
  onConversationChanged: ConversationChanged;
}) {
  const { conversationId } = useParams();
  const controller = useConversation(conversationId, onConversationChanged);
  return <ConversationPage controller={controller} />;
}

function Workspace() {
  const location = useLocation();
  const navigate = useNavigate();
  const history = useConversationList();
  const settingsController = useSettings();
  const refreshHistory = history.refresh;
  const clearStoredHistory = history.clearHistory;
  const onConversationChanged = useCallback(() => {
    void refreshHistory();
  }, [refreshHistory]);

  useEffect(() => {
    document.documentElement.classList.toggle(
      "reduce-motion",
      settingsController.settings.reduceMotion,
    );
  }, [settingsController.settings.reduceMotion]);

  const newChat = useCallback(() => {
    navigate("/");
  }, [navigate]);

  const clearHistory = useCallback(async () => {
    await clearStoredHistory();
  }, [clearStoredHistory]);

  return (
    <AppLayout
      conversations={history.conversations}
      historyLoading={history.loading}
      historyError={history.error}
      onRetryHistory={() => void refreshHistory()}
      onNewChat={newChat}
    >
      <Routes>
        <Route path="/" element={<HomeRoute onConversationChanged={onConversationChanged} />} />
        <Route
          key={location.pathname}
          path="/c/:conversationId"
          element={<ConversationRoute onConversationChanged={onConversationChanged} />}
        />
        <Route path="/explore" element={<ExplorePage />} />
        <Route
          path="/settings"
          element={
            <SettingsPage settingsController={settingsController} onClearHistory={clearHistory} />
          }
        />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </AppLayout>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <Workspace />
    </BrowserRouter>
  );
}
