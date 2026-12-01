import { Outlet } from "react-router";
import { ChatProvider } from "../contexts/ChatContext";
import { PermissionsProvider } from "../contexts/PermissionsContext";
import { FavoritesProvider } from "../contexts/FavoritesContext";
import { ClusterUpdateDemoProvider } from "../contexts/ClusterUpdateDemoContext";
import { OlmOperatingModeProvider } from "../contexts/OlmOperatingModeContext";
import { LightspeedMastheadPreferencesProvider } from "../contexts/LightspeedMastheadPreferences";
import { PrototypeDemoProvider } from "../contexts/PrototypeDemoContext";
import { ToastProvider } from "../contexts/ToastContext";
import LightSpeedGlobalMount from "./LightSpeedGlobalMount";

export default function RootLayout() {
  return (
    <ToastProvider>
      <PermissionsProvider>
        <ChatProvider>
          <LightspeedMastheadPreferencesProvider>
            <FavoritesProvider>
              <ClusterUpdateDemoProvider>
                <OlmOperatingModeProvider>
                  <PrototypeDemoProvider>
                    <Outlet />
                    <LightSpeedGlobalMount />
                  </PrototypeDemoProvider>
                </OlmOperatingModeProvider>
              </ClusterUpdateDemoProvider>
            </FavoritesProvider>
          </LightspeedMastheadPreferencesProvider>
        </ChatProvider>
      </PermissionsProvider>
    </ToastProvider>
  );
}