import { ReactNode, useContext } from "react";

// context
import { GlobalStateContext } from "@/context/GlobalContext";

/** Admin settings screen. Each game passes its own admin tools as children (via PageContainer's `adminContent`). */
export const AdminView = ({ children }: { children?: ReactNode }) => {
  const { droppedAsset } = useContext(GlobalStateContext);
  const imgSrc = droppedAsset?.topLayerURL || droppedAsset?.bottomLayerURL;

  return (
    <div style={{ position: "relative" }}>
      {imgSrc && <img className="w-96 h-96 object-cover rounded-2xl my-4" alt="preview" src={imgSrc} />}
      {children}
    </div>
  );
};

export default AdminView;
