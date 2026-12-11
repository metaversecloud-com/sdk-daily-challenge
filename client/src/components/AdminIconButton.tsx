export const AdminIconButton = ({
  setShowSettings,
  showSettings,
}: {
  setShowSettings: (value: boolean) => void;
  showSettings: boolean;
}) => {
  return (
    <button
      type="button"
      className="btn btn-icon icon-with-rounded-border"
      aria-label={showSettings ? "Close admin settings" : "Admin settings"}
      onClick={() => setShowSettings(showSettings)}
    >
      <img
        src={`https://sdk-style.s3.amazonaws.com/icons/${showSettings ? "arrow" : "cog"}.svg`}
        alt=""
        aria-hidden="true"
      />
    </button>
  );
};

export default AdminIconButton;
