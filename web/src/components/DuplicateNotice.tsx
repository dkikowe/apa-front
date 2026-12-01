export type DuplicateDetails = {
  participantId?: string;
  participantName?: string;
  paymentId?: string;
  paymentYear?: number;
  message?: string;
};

export function DuplicateNotice({ details }: { details: DuplicateDetails }) {
  const { participantId, participantName, paymentId, paymentYear } = details;
  const participantUrl = participantId && `/participants/${participantId}`;
  const paymentUrl =
    participantUrl && paymentId
      ? `${participantUrl}${paymentYear ? `?year=${paymentYear}` : ""}#payment-${paymentId}`
      : participantUrl;
  return (
    <div className="duplicate-warning" role="alert">
      <div>
        <strong>
          {(paymentId && participantName
            ? "Бұл чек бұрын тіркелген."
            : details.message) ||
            "Бұл жазба бұрын тіркелген. Қайта қосуға болмайды."}
        </strong>
        {paymentId && participantName && <p>Қатысушы — {participantName}</p>}
        {paymentUrl && (
          <a className="button button-outline" href={paymentUrl}>
            {paymentId ? "Тіркелген төлемді ашу" : "Бұрынғы жазбаны ашу"}
          </a>
        )}
      </div>
    </div>
  );
}
