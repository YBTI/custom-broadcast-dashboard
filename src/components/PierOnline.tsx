const PIER_ONLINE_URL = 'https://pier-online.web.app/login/?redirect=%2Fbroadcast%2Foperator%2Flive-setting';

export function PierOnline() {
  return (
    <div className="h-full">
      <iframe
        src={PIER_ONLINE_URL}
        className="h-full w-full"
        style={{ minHeight: 'calc(100vh - 120px)' }}
        title="Pier Online"
        allow="fullscreen"
      />
    </div>
  );
}
