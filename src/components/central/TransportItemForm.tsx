import { useEffect, useId, useState } from 'react';
import { OptionChipGroup, type ChipOption } from '../quiz/OptionChipGroup';
import { Button } from '../shell/Button';
import { TextField } from '../inputs/TextField';
import { CurrencySelect } from '../inputs/CurrencySelect';
import { AirportField } from '../inputs/AirportField';
import { DateField, type TripDateRange } from '../inputs/DateField';
import { TimeField } from '../inputs/TimeField';
import { VoucherUpload } from './VoucherUpload';
import { readTransportFile, type MockVoucherFields } from '../../data/mockVouchers';
import { TRANSPORT_FILE_FIELDS, transportFieldValues } from '../../utils/transportFields';
import { useTrip } from '../../context/TripContext';
import { nonEmptyKeys, useAutofill, type AutofillField } from '../../hooks/useAutofill';
import { MISSING_COST_TEXT, MissingHint } from '../inputs/MissingHint';
import { transportTypeIcon } from '../../utils/transportSummary';
import { joinDisplayDateTime, splitDisplayDateTime } from '../../utils/dateMask';
import { getTripEndISO, getTripStartISO } from '../../utils/itinerary';
import type { TransportItem, TransportType } from '../../context/TripContext';
import styles from './TransportItemForm.module.css';

interface TransportItemFormProps {
  /** null = criando um novo item; preenchido = editando um item existente */
  initialItem: TransportItem | null;
  /** item novo: o tipo do chip tocado na lista (ajustes-116); dá pra trocar no formulário */
  initialType?: TransportType;
  /** item novo aberto por um comprovante de 1 trecho enviado no topo da aba (ajustes-116): lê ao abrir */
  initialFile?: File;
  /**
   * item novo: comprovante com 2 ou mais trechos enviado aqui dentro (ajustes-116) — a lista fecha
   * o formulário e mostra "Encontramos N trechos". Editando, o comprovante só reescreve este item.
   */
  onManyLegs?: (file: File) => void;
  onSave: (item: TransportItem) => void;
  /** fecha sem salvar (ajustes-86, substitui a decisão do ajuste 56): item novo não é criado; edição volta ao cartão */
  onCancel: () => void;
  /** só passado quando initialItem existe (editando) */
  onRemove?: () => void;
}

/** a mesma ordem e os mesmos rótulos dos chips da lista (ajustes-116) */
export const TRANSPORT_TYPE_OPTIONS: ChipOption<TransportType>[] = [
  { value: 'voo', label: 'Voo', icon: transportTypeIcon('voo') },
  { value: 'trem', label: 'Trem', icon: transportTypeIcon('trem') },
  { value: 'onibus', label: 'Ônibus', icon: transportTypeIcon('onibus') },
  { value: 'carro-locado', label: 'Carro alugado', icon: transportTypeIcon('carro-locado') },
];

interface DateTimeRowProps {
  id: string;
  dateLabel: string;
  timeLabel?: string;
  /** "dd/mm/aaaa hh:mm" — o formato guardado (a Agenda do dia lê assim) */
  value: string;
  onChange: (value: string) => void;
  highlight: boolean;
  /** o voucher não trouxe a data (ajustes-108): a marca fica na data, com o aviso */
  missing?: boolean;
  tripRange: TripDateRange;
}

/**
 * Data + hora lado a lado (ajustes-86, "Campos de data e hora" no CLAUDE.md): o "Data/hora" em texto
 * livre virou DateField + TimeField. O dado continua junto, "22/11/2026 14:00".
 */
function DateTimeRow({ id, dateLabel, timeLabel = 'Hora', value, onChange, highlight, missing, tripRange }: DateTimeRowProps) {
  const { dateISO, time } = splitDisplayDateTime(value);
  return (
    <div className={styles.dateTimeRow}>
      <DateField
        id={`${id}-date`}
        label={dateLabel}
        valueISO={dateISO}
        onChange={(iso) => onChange(joinDisplayDateTime(iso, time))}
        tripRange={tripRange}
        highlight={highlight}
        missing={missing}
      />
      <TimeField
        id={`${id}-time`}
        label={timeLabel}
        value={time}
        onChange={(t) => onChange(joinDisplayDateTime(dateISO, t))}
        highlight={highlight}
      />
    </div>
  );
}

export function TransportItemForm({
  initialItem,
  initialType,
  initialFile,
  onManyLegs,
  onSave,
  onCancel,
  onRemove,
}: TransportItemFormProps) {
  const baseId = useId();

  const routeItem =
    initialItem && (initialItem.type === 'voo' || initialItem.type === 'onibus' || initialItem.type === 'trem')
      ? initialItem
      : null;
  const train = initialItem && initialItem.type === 'trem' ? initialItem : null;
  const carRental = initialItem && initialItem.type === 'carro-locado' ? initialItem : null;

  const [type, setType] = useState<TransportType | null>(initialItem?.type ?? initialType ?? 'voo');
  const [company, setCompany] = useState(initialItem?.company ?? '');
  const flight = initialItem && initialItem.type === 'voo' ? initialItem : null;
  const [flightNumber, setFlightNumber] = useState(flight?.flightNumber ?? '');
  const [locator, setLocator] = useState(flight?.locator ?? '');
  const [flightClass, setFlightClass] = useState(flight?.travelClass ?? '');
  const [baggage, setBaggage] = useState(flight?.baggage ?? '');
  const [origin, setOrigin] = useState(routeItem?.origin ?? '');
  const [destination, setDestination] = useState(routeItem?.destination ?? '');
  const [departureAt, setDepartureAt] = useState(routeItem?.departureAt ?? '');
  const [arrivalAt, setArrivalAt] = useState(routeItem?.arrivalAt ?? '');

  /** a data de chegada já vem com a da partida — a pessoa só muda se virar o dia (ajustes-86) */
  function handleDepartureChange(next: string) {
    setDepartureAt(next);
    const dep = splitDisplayDateTime(next);
    const arr = splitDisplayDateTime(arrivalAt);
    if (dep.dateISO && !arr.dateISO) setArrivalAt(joinDisplayDateTime(dep.dateISO, arr.time));
  }
  const [trainNumber, setTrainNumber] = useState(train?.trainNumber ?? '');
  const [travelClass, setTravelClass] = useState(train?.travelClass ?? '');
  const [seat, setSeat] = useState(train?.seat ?? '');
  const [bookingCode, setBookingCode] = useState(train?.bookingCode ?? '');
  const [vehicleCategory, setVehicleCategory] = useState(carRental?.vehicleCategory ?? '');
  const [pickupLocation, setPickupLocation] = useState(carRental?.pickupLocation ?? '');
  const [pickupAt, setPickupAt] = useState(carRental?.pickupAt ?? '');
  const [dropoffLocation, setDropoffLocation] = useState(carRental?.dropoffLocation ?? '');
  const [dropoffAt, setDropoffAt] = useState(carRental?.dropoffAt ?? '');
  const trip = useTrip();
  const [costAmount, setCostAmount] = useState(initialItem?.costAmount ?? '');
  // padrão em real (ajustes-101e; era a moeda do destino, ajustes-98), editável pelo select
  const [costCurrencyCode, setCostCurrencyCode] = useState(initialItem?.costCurrencyCode ?? 'BRL');
  const [voucherFileName, setVoucherFileName] = useState<string | null>(initialItem?.voucherFileName ?? null);
  // trecho salvo de um comprovante com vários (ajustes-116): abre com as marcas do que faltou
  const af = useAutofill(initialItem?.fileMissing?.map((f) => f.key));
  const tripRange = { startISO: getTripStartISO(trip.destinations), endISO: getTripEndISO(trip.destinations) };
  // sugestão de aeroportos sem digitar: a cidade do item (calculada pelo app) ou a 1ª da viagem
  const destinationEntry =
    trip.destinations.find((d) => d.id === initialItem?.destinationId) ??
    [...trip.destinations].sort((a, b) => (a.dateStart ?? '9999').localeCompare(b.dateStart ?? '9999'))[0];

  /** leitura simulada (ajustes-84): arquivo de exemplo conhecido ou o voucher de exemplo da viagem — sempre preenche */
  function handleVoucherFile(file: File) {
    const { legs } = readTransportFile(file, trip.destinations);
    // item novo e comprovante com vários trechos (ajustes-116): quem confirma os trechos é a lista
    if (!initialItem && legs.length > 1 && onManyLegs) {
      onManyLegs(file);
      return;
    }
    // editando, ou 1 trecho: o 1º trecho preenche este item
    const fields = legs[0];
    setVoucherFileName(file.name);
    af.read(
      () => applyVoucher(fields),
      TRANSPORT_FILE_FIELDS[fields.type].map((f) => f.key),
    );
  }

  // comprovante de 1 trecho enviado no topo da aba: o formulário abre já lendo (ajustes-116)
  useEffect(() => {
    if (initialFile) handleVoucherFile(initialFile);
    // só ao abrir (no StrictMode roda 2 vezes; a 2ª leitura recomeça a 1ª, sem efeito visível)
  }, []);

  /**
   * Campos que o voucher de cada tipo poderia preencher, na ordem da tela (ajustes-108) — o que
   * vier vazio fica marcado e entra no "Faltou: …". O voucher nunca traz o custo.
   */
  function fieldsFor(t: TransportType | null): AutofillField[] {
    if (!t) return [];
    const values: Record<string, string> = {
      company,
      'flight-number': flightNumber,
      origin,
      destination,
      departure: departureAt,
      arrival: arrivalAt,
      locator,
      'flight-class': flightClass,
      baggage,
      'train-number': trainNumber,
      'travel-class': travelClass,
      seat,
      'booking-code': bookingCode,
      'vehicle-category': vehicleCategory,
      'pickup-location': pickupLocation,
      'pickup-at': pickupAt,
      'dropoff-location': dropoffLocation,
      'dropoff-at': dropoffAt,
      'cost-amount': costAmount,
    };
    return TRANSPORT_FILE_FIELDS[t].map((f) => ({
      key: f.key,
      label: f.label,
      value: values[f.key],
      id: `${baseId}-${f.idSuffix ?? f.key}`,
    }));
  }

  const missingFields = af.pending(fieldsFor(type));
  const missingKeys = new Set(missingFields.map((f) => f.key));
  const ms = (key: string) => missingKeys.has(key);

  /** preenche os campos e devolve as chaves (sufixo do id) que mudaram, pro destaque */
  function applyVoucher(match: MockVoucherFields): string[] {
    setType(match.type);
    setCompany(match.company);
    if (match.type === 'voo') {
      setFlightNumber(match.flightNumber);
      setOrigin(match.origin);
      setDestination(match.destination);
      setDepartureAt(match.departureAt);
      setArrivalAt(match.arrivalAt);
      setLocator(match.locator);
      setFlightClass(match.travelClass);
      setBaggage(match.baggage);
    } else if (match.type === 'onibus') {
      setOrigin(match.origin);
      setDestination(match.destination);
      setDepartureAt(match.departureAt);
      setArrivalAt(match.arrivalAt);
    } else if (match.type === 'trem') {
      setTrainNumber(match.trainNumber);
      setOrigin(match.origin);
      setDestination(match.destination);
      setDepartureAt(match.departureAt);
      setArrivalAt(match.arrivalAt);
      setTravelClass(match.travelClass);
      setSeat(match.seat);
      setBookingCode(match.bookingCode);
    } else {
      setVehicleCategory(match.vehicleCategory);
      setPickupLocation(match.pickupLocation);
      setPickupAt(match.pickupAt);
      setDropoffLocation(match.dropoffLocation);
      setDropoffAt(match.dropoffAt);
    }
    return nonEmptyKeys(transportFieldValues(match));
  }

  function handleRemoveVoucher() {
    setVoucherFileName(null);
    af.reset();
  }

  function handleSave() {
    if (!type) return;
    const id = initialItem?.id ?? `${type}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    // o destino é calculado pelo TripContext ao salvar (ajustes-116); o que o arquivo não trouxe
    // e continua vazio segue marcado no card
    const stillMissing = af.pending(fieldsFor(type)).map((f) => ({ key: f.key, label: f.label }));
    const base = {
      id,
      destinationId: initialItem?.destinationId ?? null,
      fileMissing: stillMissing.length > 0 ? stillMissing : undefined,
      costAmount,
      costCurrencyCode,
      voucherFileName,
    };

    if (type === 'voo') {
      onSave({
        ...base,
        type,
        company,
        flightNumber,
        origin,
        destination,
        departureAt,
        arrivalAt,
        locator,
        travelClass: flightClass,
        baggage,
      });
    } else if (type === 'onibus') {
      onSave({ ...base, type, company, origin, destination, departureAt, arrivalAt });
    } else if (type === 'trem') {
      onSave({
        ...base,
        type,
        company,
        trainNumber,
        origin,
        destination,
        departureAt,
        arrivalAt,
        travelClass,
        seat,
        bookingCode,
      });
    } else {
      onSave({ ...base, type, company, vehicleCategory, pickupLocation, pickupAt, dropoffLocation, dropoffAt });
    }
  }

  return (
    <div className={styles.form}>
      <VoucherUpload
        fileName={voucherFileName}
        reading={af.reading}
        filled={af.filled}
        unread={af.unread}
        missingFields={missingFields}
        onFileSelected={handleVoucherFile}
        onRemove={handleRemoveVoucher}
        hint="Tem o comprovante? Envie pra preencher os campos."
        buttonLabel="Enviar comprovante"
        fileNoun="comprovante"
      />

      {/* campos desabilitados enquanto "lê" o arquivo (ajustes-84); display: contents mantém o gap do formulário */}
      <fieldset disabled={af.reading} className="contents">

      <OptionChipGroup legend="Tipo de transporte" options={TRANSPORT_TYPE_OPTIONS} value={type} onChange={setType} />

      {type === 'voo' && (
        <>
          <TextField
            id={`${baseId}-company`}
            highlight={af.hl('company')}
            missing={ms('company')}
            label="Companhia aérea"
            value={company}
            onChange={setCompany}
            autoComplete="off"
          />
          <TextField
            id={`${baseId}-flight-number`}
            highlight={af.hl('flight-number')}
            missing={ms('flight-number')}
            label="Número do voo"
            value={flightNumber}
            onChange={setFlightNumber}
            autoComplete="off"
          />
          {/* aeroporto da base (ajustes-86); sem digitar, sugere os da cidade deste destino */}
          <AirportField
            id={`${baseId}-origin`}
            highlight={af.hl('origin')}
            missing={ms('origin')}
            label="Origem"
            value={origin}
            onChange={setOrigin}
            suggestCityId={destinationEntry?.cityId}
            suggestCityName={destinationEntry?.city}
          />
          <AirportField
            id={`${baseId}-destination`}
            highlight={af.hl('destination')}
            missing={ms('destination')}
            label="Destino"
            value={destination}
            onChange={setDestination}
            suggestCityId={destinationEntry?.cityId}
            suggestCityName={destinationEntry?.city}
          />
          <DateTimeRow
            id={`${baseId}-departure`}
            dateLabel="Data de partida"
            value={departureAt}
            onChange={handleDepartureChange}
            highlight={af.hl('departure')}
            missing={ms('departure')}
            tripRange={tripRange}
          />
          <DateTimeRow
            id={`${baseId}-arrival`}
            dateLabel="Data de chegada"
            value={arrivalAt}
            onChange={setArrivalAt}
            highlight={af.hl('arrival')}
            missing={ms('arrival')}
            tripRange={tripRange}
          />
          <TextField
            id={`${baseId}-locator`}
            highlight={af.hl('locator')}
            missing={ms('locator')}
            label="Localizador (opcional)"
            placeholder="Digite o código da reserva"
            value={locator}
            onChange={(v) => setLocator(v.toUpperCase())}
            autoComplete="off"
            autoCapitalize="characters"
          />
          <TextField
            id={`${baseId}-flight-class`}
            highlight={af.hl('flight-class')}
            missing={ms('flight-class')}
            label="Classe (opcional)"
            placeholder="Digite a classe"
            value={flightClass}
            onChange={setFlightClass}
            autoComplete="off"
          />
          <TextField
            id={`${baseId}-baggage`}
            highlight={af.hl('baggage')}
            missing={ms('baggage')}
            label="Bagagem (opcional)"
            placeholder="Digite o que está incluído"
            value={baggage}
            onChange={setBaggage}
            autoComplete="off"
          />
        </>
      )}

      {type === 'onibus' && (
        <>
          <TextField
            id={`${baseId}-company`}
            highlight={af.hl('company')}
            missing={ms('company')}
            label="Empresa"
            value={company}
            onChange={setCompany}
            autoComplete="off"
          />
          <TextField id={`${baseId}-origin`} highlight={af.hl('origin')}
            missing={ms('origin')} label="Origem" value={origin} onChange={setOrigin} autoComplete="off" />
          <TextField
            id={`${baseId}-destination`}
            highlight={af.hl('destination')}
            missing={ms('destination')}
            label="Destino"
            value={destination}
            onChange={setDestination}
            autoComplete="off"
          />
          <DateTimeRow
            id={`${baseId}-departure`}
            dateLabel="Data de saída"
            value={departureAt}
            onChange={handleDepartureChange}
            highlight={af.hl('departure')}
            missing={ms('departure')}
            tripRange={tripRange}
          />
          <DateTimeRow
            id={`${baseId}-arrival`}
            dateLabel="Data de chegada"
            value={arrivalAt}
            onChange={setArrivalAt}
            highlight={af.hl('arrival')}
            missing={ms('arrival')}
            tripRange={tripRange}
          />
        </>
      )}

      {type === 'trem' && (
        <>
          <TextField
            id={`${baseId}-company`}
            highlight={af.hl('company')}
            missing={ms('company')}
            label="Operadora"
            placeholder="Digite o nome da operadora"
            value={company}
            onChange={setCompany}
            autoComplete="off"
          />
          <TextField
            id={`${baseId}-train-number`}
            highlight={af.hl('train-number')}
            missing={ms('train-number')}
            label="Número do trem ou linha"
            value={trainNumber}
            onChange={setTrainNumber}
            autoComplete="off"
          />
          <TextField
            id={`${baseId}-origin`}
            highlight={af.hl('origin')}
            missing={ms('origin')}
            label="Estação de embarque"
            value={origin}
            onChange={setOrigin}
            autoComplete="off"
          />
          <TextField
            id={`${baseId}-destination`}
            highlight={af.hl('destination')}
            missing={ms('destination')}
            label="Estação de desembarque"
            value={destination}
            onChange={setDestination}
            autoComplete="off"
          />
          <DateTimeRow
            id={`${baseId}-departure`}
            dateLabel="Data de partida"
            value={departureAt}
            onChange={handleDepartureChange}
            highlight={af.hl('departure')}
            missing={ms('departure')}
            tripRange={tripRange}
          />
          <DateTimeRow
            id={`${baseId}-arrival`}
            dateLabel="Data de chegada"
            value={arrivalAt}
            onChange={setArrivalAt}
            highlight={af.hl('arrival')}
            missing={ms('arrival')}
            tripRange={tripRange}
          />
          <TextField
            id={`${baseId}-travel-class`}
            highlight={af.hl('travel-class')}
            missing={ms('travel-class')}
            label="Classe (opcional)"
            placeholder="Digite a classe"
            value={travelClass}
            onChange={setTravelClass}
            autoComplete="off"
          />
          <TextField
            id={`${baseId}-seat`}
            highlight={af.hl('seat')}
            missing={ms('seat')}
            label="Vagão e assento (opcional)"
            placeholder="Digite vagão e assento"
            value={seat}
            onChange={setSeat}
            autoComplete="off"
          />
          <TextField
            id={`${baseId}-booking-code`}
            highlight={af.hl('booking-code')}
            missing={ms('booking-code')}
            label="Código da reserva (opcional)"
            value={bookingCode}
            onChange={setBookingCode}
            autoComplete="off"
            autoCapitalize="characters"
          />
        </>
      )}

      {type === 'carro-locado' && (
        <>
          <TextField
            id={`${baseId}-company`}
            highlight={af.hl('company')}
            missing={ms('company')}
            label="Locadora"
            value={company}
            onChange={setCompany}
            autoComplete="off"
          />
          <TextField
            id={`${baseId}-vehicle-category`}
            highlight={af.hl('vehicle-category')}
            missing={ms('vehicle-category')}
            label="Categoria do veículo"
            placeholder="Digite a categoria"
            value={vehicleCategory}
            onChange={setVehicleCategory}
            autoComplete="off"
          />
          <TextField
            id={`${baseId}-pickup-location`}
            highlight={af.hl('pickup-location')}
            missing={ms('pickup-location')}
            label="Local de retirada"
            value={pickupLocation}
            onChange={setPickupLocation}
            autoComplete="off"
          />
          <DateTimeRow
            id={`${baseId}-pickup-at`}
            dateLabel="Data de retirada"
            value={pickupAt}
            onChange={setPickupAt}
            highlight={af.hl('pickup-at')}
            missing={ms('pickup-at')}
            tripRange={tripRange}
          />
          <TextField
            id={`${baseId}-dropoff-location`}
            highlight={af.hl('dropoff-location')}
            missing={ms('dropoff-location')}
            label="Local de devolução"
            value={dropoffLocation}
            onChange={setDropoffLocation}
            autoComplete="off"
          />
          <DateTimeRow
            id={`${baseId}-dropoff-at`}
            dateLabel="Data de devolução"
            value={dropoffAt}
            onChange={setDropoffAt}
            highlight={af.hl('dropoff-at')}
            missing={ms('dropoff-at')}
            tripRange={tripRange}
          />
        </>
      )}

      {type && (
        // aviso do custo fora da linha Custo + Moeda, pra não desalinhar as duas caixas (ajustes-108)
        <div className="flex flex-col gap-(--space-label)">
        <div className={styles.costRow}>
          <TextField
            id={`${baseId}-cost-amount`}
            label="Custo (opcional)"
            placeholder="Digite o valor"
            value={costAmount}
            onChange={setCostAmount}
            autoComplete="off"
            missing={ms('cost-amount') && MISSING_COST_TEXT}
            missingHintOutside
          />
          <CurrencySelect
            id={`${baseId}-cost-currency`}
            label="Moeda do custo"
            value={costCurrencyCode}
            onChange={setCostCurrencyCode}
          />
        </div>
        <MissingHint fieldId={`${baseId}-cost-amount`} missing={ms('cost-amount') && MISSING_COST_TEXT} />
        </div>
      )}

      </fieldset>

      <div className={styles.actions}>
        <Button fullWidth disabled={!type} onClick={handleSave}>
          Salvar transporte
        </Button>
        <Button variant="secondary" fullWidth onClick={onCancel}>
          Cancelar
        </Button>
        {onRemove && (
          <div className={styles.secondaryActions}>
            <button
              type="button"
              className={`${styles.textButton} ${styles.removeButton} ${styles.removeOnly}`}
              onClick={onRemove}
            >
              Remover transporte
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
