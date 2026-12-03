// "My profile" (#842): reads the signed-in player's own rating row when it opens and draws ProfileView with it
// ("loading" until the answer, "failed" when it could not be read, null for a player with no ranked game yet).
// Opened from the online lobby, beside "Find a ranked game".
import { useEffect, useState } from "react";
import { DeleteAccount } from "./DeleteAccount.tsx";
import type { LobbyEndpoint } from "./lobbyHttp.ts";
import { playerRating } from "./playerRating.ts";
import type { PlayerRating } from "./playerRating.ts";
import { ProfileView } from "./ProfileView.tsx";

export type ProfileScreenProps = {
  endpoint: LobbyEndpoint;
  accessToken: () => Promise<string | null>;
  playerId: string;
  onBack: () => void;
  /** The player deleted their account (#744): sign out here. */
  onDeleted: () => void;
};

type Reading = PlayerRating | null | "loading" | "failed";

export function ProfileScreen({ endpoint, accessToken, playerId, onBack, onDeleted }: Readonly<ProfileScreenProps>) {
  const [rating, setRating] = useState<Reading>("loading");
  useEffect(() => {
    let current = true;
    void accessToken()
      .then((token) => playerRating(endpoint, token, playerId))
      .then(
        (result) => {
          if (current) setRating(result.ok ? result.value : "failed");
        },
        () => {
          if (current) setRating("failed");
        },
      );
    return () => {
      current = false;
    };
  }, [endpoint, accessToken, playerId]);
  return (
    <ProfileView
      name="My profile"
      rating={rating}
      onBack={onBack}
      account={<DeleteAccount endpoint={endpoint} accessToken={accessToken} onDeleted={onDeleted} />}
    />
  );
}
