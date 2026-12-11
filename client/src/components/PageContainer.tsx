import { ReactNode, useContext, useState } from "react";

// components
import { AdminView, AdminIconButton, AllGamesButton, Loading } from "@/components";

// context
import { GlobalStateContext } from "@context/GlobalContext";

// utils
import { GameId } from "@/utils/games";

export const PageContainer = ({
  children,
  isLoading,
  headerText,
  headerImage,
  adminContent,
  game,
}: {
  children: ReactNode;
  isLoading: boolean;
  /** Page title. With `headerImage` it becomes the logo's alt text. */
  headerText?: string;
  /** Logo shown in place of the header text. */
  headerImage?: string;
  /** The game's admin tools, shown in AdminView when the admin gear is open. */
  adminContent?: ReactNode;
  /** When set, shows the "All games" button that returns to the games menu. */
  game?: GameId;
}) => {
  const { error, isAdmin } = useContext(GlobalStateContext);
  const [showSettings, setShowSettings] = useState(false);

  const showAdminButton = isAdmin && !isLoading;

  return (
    <div className="p-4 mb-28">
      {(game || showAdminButton) && (
        <div className="dc-page-header">
          {game && (
            <nav aria-label="Games">
              <AllGamesButton game={game} />
            </nav>
          )}
          {showAdminButton && (
            <div className="dc-page-header-end">
              <AdminIconButton setShowSettings={() => setShowSettings(!showSettings)} showSettings={showSettings} />
            </div>
          )}
        </div>
      )}
      {isLoading ? (
        <Loading />
      ) : (
        <>
          {headerImage ? (
            <div className="pt-1 pb-4">
              <h2 className="dc-logo">
                <img src={headerImage} alt={headerText ?? ""} />
              </h2>
            </div>
          ) : (
            headerText && (
              <div className="pb-6">
                <h2>{headerText}</h2>
              </div>
            )
          )}
          {showSettings ? <AdminView>{adminContent}</AdminView> : children}
          {error && <p className="p3 pt-10 text-center text-error">{error}</p>}
        </>
      )}
    </div>
  );
};

export default PageContainer;
