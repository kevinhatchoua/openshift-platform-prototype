import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";

const LS_KEY = "ocs-lightspeed-masthead-prefs";

type Stored = {
  /** User preference: show centered masthead prompt (robot launcher stays available). */
  userMastheadPrompt?: boolean;
  /** Cluster admin: allow masthead prompt console-wide (Console operator). */
  clusterMastheadPrompt?: boolean;
};

function readStored(): Stored {
  try {
    return JSON.parse(localStorage.getItem(LS_KEY) || "{}") as Stored;
  } catch {
    return {};
  }
}

function writeStored(next: Stored) {
  try {
    localStorage.setItem(LS_KEY, JSON.stringify(next));
  } catch {
    /* ignore */
  }
}

type LightspeedMastheadPreferencesValue = {
  userMastheadPrompt: boolean;
  clusterMastheadPrompt: boolean;
  /** False when admin disabled cluster-wide or user turned off their prompt. */
  showMastheadPromptBar: boolean;
  setUserMastheadPrompt: (enabled: boolean) => void;
  setClusterMastheadPrompt: (enabled: boolean) => void;
};

const LightspeedMastheadPreferencesContext = createContext<LightspeedMastheadPreferencesValue | null>(null);

export function LightspeedMastheadPreferencesProvider({ children }: { children: ReactNode }) {
  const initial = readStored();
  const [userMastheadPrompt, setUserMastheadPromptState] = useState(
    initial.userMastheadPrompt ?? true,
  );
  const [clusterMastheadPrompt, setClusterMastheadPromptState] = useState(
    initial.clusterMastheadPrompt ?? true,
  );

  const persist = useCallback((patch: Stored) => {
    writeStored({ ...readStored(), ...patch });
  }, []);

  const setUserMastheadPrompt = useCallback(
    (enabled: boolean) => {
      setUserMastheadPromptState(enabled);
      persist({ userMastheadPrompt: enabled });
    },
    [persist],
  );

  const setClusterMastheadPrompt = useCallback(
    (enabled: boolean) => {
      setClusterMastheadPromptState(enabled);
      persist({ clusterMastheadPrompt: enabled });
    },
    [persist],
  );

  const value = useMemo(
    (): LightspeedMastheadPreferencesValue => ({
      userMastheadPrompt,
      clusterMastheadPrompt,
      showMastheadPromptBar: clusterMastheadPrompt && userMastheadPrompt,
      setUserMastheadPrompt,
      setClusterMastheadPrompt,
    }),
    [clusterMastheadPrompt, setClusterMastheadPrompt, setUserMastheadPrompt, userMastheadPrompt],
  );

  return (
    <LightspeedMastheadPreferencesContext.Provider value={value}>
      {children}
    </LightspeedMastheadPreferencesContext.Provider>
  );
}

export function useLightspeedMastheadPreferences() {
  const ctx = useContext(LightspeedMastheadPreferencesContext);
  if (!ctx) {
    throw new Error("useLightspeedMastheadPreferences must be used within LightspeedMastheadPreferencesProvider");
  }
  return ctx;
}