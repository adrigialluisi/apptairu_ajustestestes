import { useId, useState } from 'react';
import { OptionChipGroup, type ChipOption } from '../quiz/OptionChipGroup';
import { Button } from '../shell/Button';
import { TextField } from '../inputs/TextField';
import { CurrencySelect } from '../inputs/CurrencySelect';
import { DateRangeField } from '../inputs/DateRangeField';
import { VoucherUpload } from './VoucherUpload';
import { HotelSearchField } from './HotelSearchField';
import { HotelInfo } from './HotelInfo';
import { readStayFile } from '../../data/mockVouchers';
import { nonEmptyKeys, useAutofill, type AutofillField } from '../../hooks/useAutofill';
import { MISSING_COST_TEXT, MissingHint } from '../inputs/MissingHint';
import { stayTypeIcon, stayTypeLabel } from '../../utils/staySummary';
import { TimeField } from '../inputs/TimeField';
import { getHotel, type HotelEntry } from '../../data';
import type { StayItem, StayType, TripDestination } from '../../context/TripContext';
import styles from './TransportItemForm.module.css';
import formStyles from './StayItemForm.module.css';

interface StayItemFormProps {
  destination: TripDestination;
  /** null = criando um novo item; preenchido = editando um item existente */
  initialItem: StayItem | null;
  onSave: (item: StayItem) => void;
  /** fecha sem salvar (ajustes-86, substitui a decisão do ajuste 56): item novo não é criado; edição volta ao cartão */
  onCancel: () => void;
  /** só passado quando initialItem existe (editando) */
  onRemove?: () => void;
}

const TYPE_OPTIONS: ChipOption<StayType>[] = [
  { value: 'hotel', label: stayTypeLabel('hotel'), icon: stayTypeIcon('hotel') },
  { value: 'apartamento', label: stayTypeLabel('apartamento'), icon: stayTypeIcon('apartamento') },
  { value: 'hostel', label: stayTypeLabel('hostel'), icon: stayTypeIcon('hostel') },
  { value: 'pousada', label: stayTypeLabel('pousada'), icon: stayTypeIcon('pousada') },
];

export function StayItemForm({ destination, initialItem, onSave, onCancel, onRemove }: StayItemFormProps) {
  const baseId = useId();

  const [type, setType] = useState<StayType>(initialItem?.type ?? 'hotel');
  const [hotelId, setHotelId] = useState<string | null>(initialItem?.hotelId ?? null);
  const [name, setName] = useState(initialItem?.name ?? '');
  const [address, setAddress] = useState(initialItem?.address ?? '');
  const [locality, setLocality] = useState(initialItem?.locality ?? destination.city);
  const [checkInDate, setCheckInDate] = useState(initialItem?.checkInDate ?? destination.dateStart);
  const [checkOutDate, setCheckOutDate] = useState(initialItem?.checkOutDate ?? destination.dateEnd);
  const [checkInTime, setCheckInTime] = useState(initialItem?.checkInTime ?? '');
  const [checkOutTime, setCheckOutTime] = useState(initialItem?.checkOutTime ?? '');
  const [datesKey, setDatesKey] = useState(0);
  const [confirmationCode, setConfirmationCode] = useState(initialItem?.confirmationCode ?? '');
  const [roomType, setRoomType] = useState(initialItem?.roomType ?? '');
  const [costAmount, setCostAmount] = useState(initialItem?.costAmount ?? '');
  // padrão = moeda do destino da hospedagem (ajustes-98), editável
  // padrão em real (ajustes-101e; era a moeda do destino, ajustes-98), editável pelo select
  const [costCurrencyCode, setCostCurrencyCode] = useState(initialItem?.costCurrencyCode ?? 'BRL');
  const [voucherFileName, setVoucherFileName] = useState<string | null>(initialItem?.voucherFileName ?? null);
  const af = useAutofill();

  const selectedHotel = getHotel(hotelId);

  /** o que o voucher poderia preencher, na ordem da tela (ajustes-108); o voucher nunca traz o custo */
  const stayFields: AutofillField[] = [
    { key: 'hotel-name', label: 'Nome da hospedagem', value: name },
    { key: 'address', label: 'Endereço', value: address },
    { key: 'locality', label: 'Cidade / local', value: locality },
    { key: 'checkin-time', label: 'Horário do check-in', value: checkInTime },
    { key: 'checkout-time', label: 'Horário do check-out', value: checkOutTime },
    { key: 'confirmation', label: 'Código da reserva', value: confirmationCode },
    { key: 'room-type', label: 'Tipo de quarto', value: roomType },
    { key: 'cost-amount', label: 'Custo', value: costAmount },
  ].map((f) => ({ ...f, id: `${baseId}-${f.key}` }));
  const missingFields = af.pending(stayFields);
  const ms = (key: string) => missingFields.some((f) => f.key === key);

  function handleNameChange(value: string) {
    setName(value);
    setHotelId(null);
  }

  function handleSelectHotel(hotel: HotelEntry) {
    setHotelId(hotel.id);
    setName(hotel.name);
    setType(hotel.type);
    setAddress(`${hotel.address}, ${hotel.neighborhood}`);
    setLocality(hotel.locality);
  }

  /** leitura simulada (ajustes-84): arquivo de exemplo conhecido ou o hotel de exemplo do destino — sempre preenche */
  function handleVoucherFile(file: File) {
    setVoucherFileName(file.name);
    const { fields: match } = readStayFile(file, destination);
    af.read(
      () => {
        applyVoucher(match);
        return nonEmptyKeys({
          'hotel-name': match.name,
          address: match.address,
          locality: match.locality,
          'checkin-time': match.checkInTime,
          'checkout-time': match.checkOutTime,
          confirmation: match.confirmationCode,
          'room-type': match.roomType,
        });
      },
      stayFields.map((f) => f.key),
    );
  }

  function applyVoucher(match: ReturnType<typeof readStayFile>['fields']) {
    setType(match.type);
    setHotelId(match.hotelId);
    setName(match.name);
    setAddress(match.address);
    setLocality(match.locality);
    setCheckInDate(match.checkInDate);
    setCheckOutDate(match.checkOutDate);
    setCheckInTime(match.checkInTime);
    setCheckOutTime(match.checkOutTime);
    setConfirmationCode(match.confirmationCode);
    setRoomType(match.roomType);
    setDatesKey((k) => k + 1);
  }

  function handleRemoveVoucher() {
    setVoucherFileName(null);
    af.reset();
  }

  function handleSave() {
    const id = initialItem?.id ?? `stay-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    onSave({
      id,
      destinationId: destination.id,
      type,
      hotelId,
      name,
      address,
      locality,
      checkInDate,
      checkOutDate,
      checkInTime,
      checkOutTime,
      confirmationCode,
      roomType,
      costAmount,
      costCurrencyCode,
      voucherFileName,
    });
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
      />

      {/* campos desabilitados enquanto "lê" o arquivo (ajustes-84); display: contents mantém o gap do formulário */}
      <fieldset disabled={af.reading} className="contents">

      <OptionChipGroup legend="Tipo de hospedagem" options={TYPE_OPTIONS} value={type} onChange={setType} />

      <HotelSearchField
        id={`${baseId}-hotel-name`}
        cityId={destination.cityId}
        cityName={destination.city}
        value={name}
        onChange={handleNameChange}
        onSelectHotel={handleSelectHotel}
        highlight={af.hl('hotel-name')}
        missing={ms('hotel-name')}
      />

      {selectedHotel && (
        <div className={formStyles.hotelPreview}>
          <HotelInfo hotel={selectedHotel} variant="preview" />
        </div>
      )}

      <TextField id={`${baseId}-address`} highlight={af.hl('address')} missing={ms('address')} label="Endereço" value={address} onChange={setAddress} autoComplete="off" />

      <TextField
        id={`${baseId}-locality`}
        highlight={af.hl('locality')}
        missing={ms('locality')}
        label="Cidade / local"
        placeholder="Digite a cidade"
        value={locality}
        onChange={setLocality}
        autoComplete="off"
      />

      <DateRangeField
        key={datesKey}
        label="Check-in e check-out"
        required={false}
        startISO={checkInDate}
        endISO={checkOutDate}
        onChange={(start, end) => {
          setCheckInDate(start);
          setCheckOutDate(end);
        }}
      />

      <div className={formStyles.timeRow}>
        <TimeField
          id={`${baseId}-checkin-time`}
          highlight={af.hl('checkin-time')}
          missing={ms('checkin-time')}
          label="Horário do check-in"
          value={checkInTime}
          onChange={setCheckInTime}
        />
        <TimeField
          id={`${baseId}-checkout-time`}
          highlight={af.hl('checkout-time')}
          missing={ms('checkout-time')}
          label="Horário do check-out"
          value={checkOutTime}
          onChange={setCheckOutTime}
        />
      </div>

      <TextField
        id={`${baseId}-confirmation`}
        highlight={af.hl('confirmation')}
        missing={ms('confirmation')}
        label="Código da reserva (opcional)"
        value={confirmationCode}
        onChange={setConfirmationCode}
        autoComplete="off"
      />

      <TextField
        id={`${baseId}-room-type`}
        highlight={af.hl('room-type')}
        missing={ms('room-type')}
        label="Tipo de quarto (opcional)"
        placeholder="Digite o tipo de quarto"
        value={roomType}
        onChange={setRoomType}
        autoComplete="off"
      />

      {/* aviso do custo fora da linha Custo + Moeda, pra não desalinhar as duas caixas (ajustes-108) */}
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

      </fieldset>

      <div className={styles.actions}>
        <Button fullWidth onClick={handleSave}>
          Salvar hospedagem
        </Button>
        <Button variant="secondary" fullWidth onClick={onCancel}>
          Cancelar
        </Button>
        {onRemove && (
          <div className={styles.secondaryActions}>
            <button
              type="button"
              className={`${styles.textButton} ${styles.removeButton} ${formStyles.removeOnly}`}
              onClick={onRemove}
            >
              Remover hospedagem
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
