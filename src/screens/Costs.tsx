import { Plus, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { AppBar } from '../components/shell/AppBar';
import { BottomNav } from '../components/shell/BottomNav';
import { Button } from '../components/shell/Button';
import { SaveToast } from '../components/shell/SaveToast';
import { ScreenShell } from '../components/shell/ScreenShell';
import { Tabs } from '../components/shell/Tabs';
import { CentralCostForm } from '../components/costs/CentralCostForm';
import { CostSummary } from '../components/costs/CostSummary';
import { CurrencyConverter } from '../components/costs/CurrencyConverter';
import { ExpenseCard, expenseCardId } from '../components/costs/ExpenseCard';
import { ExpenseForm, type ExpensePrefill } from '../components/costs/ExpenseForm';
import { SettlementPanel } from '../components/costs/SettlementPanel';
import { useTrip } from '../context/TripContext';
import { useSaveToast } from '../hooks/useSaveToast';
import { getTripToday } from '../utils/tripToday';
import { YOU, activeMembers, buildCostEntries, getMembers, isWholeTripEntry, type CostEntry } from '../utils/costs';
import { formatISOToDisplay } from '../utils/dateMask';
import { focusCard } from '../utils/focusCard';
import { useMarkSectionSeen } from '../hooks/useMarkSectionSeen';
import { Icon } from '../components/shell/Icon';
import groupStyles from '../components/central/TransportDestinationGroup.module.css';
import styles from './Costs.module.css';

const TABS_NAME = 'custos-tabs';
const FILTER_CHIP_ID = 'custos-filtro-pessoa';

type CostsTab = 'lancamentos' | 'rateio' | 'conversor';

/** State aceito na navegação pra cá (ex.: atalho "Abrir conversor" em Dicas locais). */
interface CostsLocationState {
  tab?: 'conversor';
  currencyCode?: string;
  /** veio da linha de gasto de uma parada do Roteiro (ajustes-88): rola até o lançamento e pisca */
  expenseId?: string;
}

/** data mais cedo primeiro; sem data no fim, na ordem em que foram lançados */
function byDate(a: CostEntry, b: CostEntry): number {
  if (a.date && b.date) return a.date.localeCompare(b.date);
  if (a.date) return -1;
  if (b.date) return 1;
  return 0;
}

/**
 * Custos (etapa 9 do fluxo, "Controle financeiro com rateio final") — ver
 * docs/ajustes-61-custos-lancamentos-e-rateio.md. Junta gastos lançados à
 * mão com os custos digitados na Central e monta o rateio em reais.
 */
export function Costs() {
  const trip = useTrip();
  const navigate = useNavigate();
  const location = useLocation();
  const navState = (location.state as CostsLocationState | null) ?? {};
  const { message, visible, show } = useSaveToast();
  const [tab, setTab] = useState<CostsTab>(navState.tab ?? 'lancamentos');
  const [editingId, setEditingId] = useState<string | 'new' | null>(null);
  const [prefill, setPrefill] = useState<ExpensePrefill | undefined>(undefined);
  // "Novo gasto" aberto pelo conversor (ajustes-106): título e linha de apoio próprios
  const [fromConverter, setFromConverter] = useState(false);
  /*
    "Ver lançamentos de {nome}" do Rateio (ajustes-106): Lançamentos só com o que a pessoa pagou ou
    em que tem parte. Estado da tela (some ao sair de Custos), não da viagem.
  */
  const [memberFilter, setMemberFilter] = useState<string | null>(null);
  // ajustes-89: gastos dos convidados são novidade até a pessoa sair de Custos
  useMarkSectionSeen('custos');

  useEffect(() => {
    if (navState.expenseId) focusCard(expenseCardId(navState.expenseId));
    // só na chegada à tela
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // moeda de origem do Conversor (ajustes-98): a da cidade que chamou (Dicas locais), senão a do destino
  // de hoje (viagem acontecendo), senão a do primeiro destino
  const todayDestination = trip.destinations.find(
    (d) => d.id === getTripToday(trip.destinations, trip.simulatedTodayISO)?.destinationId,
  );
  const converterFrom =
    navState.currencyCode ?? todayDestination?.currencyCode ?? trip.destinations[0]?.currencyCode ?? 'BRL';
  const tripCurrencies = [...new Set([...trip.destinations.map((d) => d.currencyCode), 'BRL'])];

  function handleLaunchFromConverter(amount: string, currencyCode: string) {
    setPrefill({ amount, currencyCode });
    setFromConverter(true);
    setEditingId('new');
    setTab('lancamentos');
  }

  function openNewExpense() {
    setPrefill(undefined);
    setFromConverter(false);
    setEditingId('new');
  }

  function showEntriesOf(memberId: string) {
    setMemberFilter(memberId);
    setTab('lancamentos');
    // o chip do filtro vem pra vista (o Rateio podia estar rolado lá embaixo)
    requestAnimationFrame(() => document.getElementById(FILTER_CHIP_ID)?.focus());
  }

  const members = getMembers(trip);
  // nos formulários entram Você e todos os convidados, aceitos ou pendentes (ajustes-95); quem saiu continua nos cards e no rateio (ajustes-83)
  const choosableMembers = activeMembers(members);
  const entries = buildCostEntries(trip);
  const listed = memberFilter
    ? entries.filter((e) => e.paidBy === memberFilter || e.splitWith.includes(memberFilter))
    : entries;
  const filterName = memberFilter ? (members.find((m) => m.id === memberFilter)?.shortName ?? 'essa pessoa') : '';
  const destinationIds = new Set(trip.destinations.map((d) => d.id));

  const groups = [
    {
      key: 'viagem',
      title: 'Viagem toda / outros lugares',
      dates: null as string | null,
      items: listed.filter((e) => isWholeTripEntry(e, destinationIds)),
    },
    ...trip.destinations.map((d) => ({
      key: d.id,
      title: `${d.city}, ${d.country}`,
      dates: d.dateStart && d.dateEnd ? `${formatISOToDisplay(d.dateStart)} – ${formatISOToDisplay(d.dateEnd)}` : null,
      items: listed.filter((e) => e.destinationId === d.id),
    })),
  ].filter((g) => g.items.length > 0);

  function handleSaved() {
    setEditingId(null);
    setPrefill(undefined);
    setFromConverter(false);
    show('Gasto salvo');
  }

  /*
    Visão da convidada (ajustes-121): gasto lançado por outra pessoa e custo que vem de Reservas
    ficam só leitura. Gasto sem `createdBy` (antigo) conta como de quem pagou.
  */
  function canEdit(entry: CostEntry): boolean {
    if (trip.viewer !== 'convidado') return true;
    if (entry.origin === 'central') return false;
    const expense = trip.expenses.find((e) => e.id === entry.id);
    return (expense?.createdBy ?? expense?.paidBy) === YOU;
  }

  function renderEntry(entry: CostEntry) {
    if (editingId !== entry.id || !canEdit(entry)) {
      return (
        <ExpenseCard
          key={entry.id}
          entry={entry}
          members={members}
          onEdit={canEdit(entry) ? () => setEditingId(entry.id) : undefined}
          isNew={trip.unseenUpdates.custos.includes(entry.id)}
          attachments={trip.expenses.find((e) => e.id === entry.id)?.attachments}
        />
      );
    }
    if (entry.origin === 'central') {
      return (
        <CentralCostForm
          key={entry.id}
          entry={entry}
          members={choosableMembers}
          onSave={(override) => {
            trip.saveCentralCostOverride(override);
            handleSaved();
          }}
        />
      );
    }
    const expense = trip.expenses.find((e) => e.id === entry.id) ?? null;
    return (
      <ExpenseForm
        key={entry.id}
        destinations={trip.destinations}
        members={choosableMembers}
        initialExpense={expense}
        onSave={(updated) => {
          trip.saveExpense(updated);
          handleSaved();
        }}
        onCancel={() => setEditingId(null)}
        onRemove={() => {
          trip.removeExpense(entry.id);
          setEditingId(null);
        }}
      />
    );
  }

  return (
    <ScreenShell
      appBar={<AppBar title="Custos da viagem" subtitle={trip.name || undefined} onHome={() => navigate('/inicio')} />}
      bottomNav={<BottomNav />}
      toast={<SaveToast visible={visible} message={message} />}
    >
      <CostSummary entries={entries} memberCount={choosableMembers.length} />

      <div className={styles.tabsBlock}>
        <Tabs
          name={TABS_NAME}
          label="Seções de custos"
          sticky
          items={[
            { value: 'lancamentos', label: 'Lançamentos' },
            { value: 'rateio', label: 'Rateio' },
            { value: 'conversor', label: 'Conversor' },
          ]}
          value={tab}
          onChange={(v) => setTab(v as typeof tab)}
        />

        {tab === 'lancamentos' && (
          <div
            role="tabpanel"
            id={`${TABS_NAME}-panel-lancamentos`}
            aria-labelledby={`${TABS_NAME}-tab-lancamentos`}
            className={styles.panel}
          >
            {/* filtro por pessoa, vindo do Rateio (ajustes-106): o ✕ tira */}
            {memberFilter && (
              <Button
                id={FILTER_CHIP_ID}
                variant="secondary"
                className="min-h-9 scroll-mt-20 self-start rounded-full bg-accent-soft px-3 text-(length:--text-sm)"
                onClick={() => setMemberFilter(null)}
                aria-label={`${memberFilter === YOU ? 'Só os meus lançamentos' : `Só os lançamentos de ${filterName}`}. Tirar o filtro`}
              >
                {memberFilter === YOU ? 'Só os meus' : `Só de ${filterName}`} <Icon icon={X} />
              </Button>
            )}
            {editingId === 'new' ? (
              <ExpenseForm
                key={prefill ? `new-${prefill.amount}-${prefill.currencyCode}` : 'new'}
                destinations={trip.destinations}
                members={choosableMembers}
                initialExpense={null}
                prefill={prefill}
                {...(fromConverter
                  ? { title: 'Novo gasto', note: 'Valor trazido do conversor. Confira antes de salvar.' }
                  : {})}
                onSave={(expense) => {
                  trip.saveExpense(expense);
                  handleSaved();
                }}
                onCancel={() => {
                  setPrefill(undefined);
                  setFromConverter(false);
                  setEditingId(null);
                }}
              />
            ) : (
              <Button variant="secondary" fullWidth onClick={openNewExpense}>
                <Icon icon={Plus} /> Lançar gasto
              </Button>
            )}

            {memberFilter && groups.length === 0 && (
              <p className={styles.emptyFilter}>
                {memberFilter === YOU ? 'Nenhum lançamento seu ainda.' : `Nenhum lançamento de ${filterName} ainda.`}
              </p>
            )}

            {groups.map((g) => (
              <div key={g.key} className={groupStyles.group}>
                <div className={groupStyles.header}>
                  <h3 className={groupStyles.title}>{g.title}</h3>
                  {g.dates && <span className={groupStyles.dates}>{g.dates}</span>}
                </div>
                {[...g.items].sort(byDate).map(renderEntry)}
              </div>
            ))}
          </div>
        )}

        {tab === 'rateio' && (
          <div
            role="tabpanel"
            id={`${TABS_NAME}-panel-rateio`}
            aria-labelledby={`${TABS_NAME}-tab-rateio`}
            className={styles.panel}
          >
            <SettlementPanel
              entries={entries}
              members={members}
              onSaved={show}
              onAddExpense={() => {
                openNewExpense();
                setTab('lancamentos');
              }}
              onShowEntriesOf={showEntriesOf}
            />
          </div>
        )}

        {tab === 'conversor' && (
          <div
            role="tabpanel"
            id={`${TABS_NAME}-panel-conversor`}
            aria-labelledby={`${TABS_NAME}-tab-conversor`}
            className={styles.panel}
          >
            <CurrencyConverter
              initialFrom={converterFrom}
              tripCurrencies={tripCurrencies}
              onLaunchExpense={handleLaunchFromConverter}
            />
          </div>
        )}
      </div>
    </ScreenShell>
  );
}
