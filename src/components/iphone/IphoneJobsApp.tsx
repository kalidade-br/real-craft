import { useEffect, useMemo, useState } from 'react';
import { Briefcase, CheckCircle2, FileText, History, LogOut, Play, ShieldCheck, Star } from 'lucide-react';
import {
  generateShiftTask,
  getCareerStats,
  JOB_BY_ID,
  JOB_CATALOG,
  type ActiveShiftTask,
  type JobId,
  type JobsPersistedState,
} from '../../game/jobsSystem';
import { worldSim } from '../../game/worldSimulation';

interface IphoneJobsAppProps {
  dark: boolean;
  jobsState: JobsPersistedState;
  activeTask: ActiveShiftTask | null;
  onHireJob: (jobId: JobId) => void;
  onQuitJob: () => void;
  onStartTask: (task: ActiveShiftTask) => void;
  onClaimTask: () => void;
}

type TabId = 'shift' | 'catalog' | 'cases' | 'history';

export function IphoneJobsApp({
  dark,
  jobsState,
  activeTask,
  onHireJob,
  onQuitJob,
  onStartTask,
  onClaimTask,
}: IphoneJobsAppProps) {
  const [tab, setTab] = useState<TabId>(jobsState.currentJobId ? 'shift' : 'catalog');
  const [catFilter, setCatFilter] = useState<string>('Todos');
  const [refreshTick, setRefreshTick] = useState(0);

  useEffect(() => {
    const unsub = worldSim.subscribe(() => setRefreshTick((t) => t + 1));
    return unsub;
  }, []);

  const currentJob = jobsState.currentJobId ? JOB_BY_ID[jobsState.currentJobId] : null;
  const currentStats = jobsState.currentJobId ? getCareerStats(jobsState, jobsState.currentJobId) : null;

  const policeCases = useMemo(() => worldSim.getPoliceCases(), [refreshTick]);
  const cityHistory = useMemo(() => worldSim.getCityHistory(), [refreshTick]);

  const categories = ['Todos', 'Transporte', 'Saúde', 'Segurança', 'Mídia', 'Serviços', 'Comércio'];
  const filteredJobs = useMemo(
    () => (catFilter === 'Todos' ? JOB_CATALOG : JOB_CATALOG.filter((j) => j.category === catFilter)),
    [catFilter]
  );

  const bgCard = dark ? 'bg-white/10 border-white/10 text-white' : 'bg-white border-black/10 text-zinc-900';
  const mutedTxt = dark ? 'text-white/65' : 'text-zinc-500';

  return (
    <div className={`h-full flex flex-col ${dark ? 'bg-[#0b101b] text-white' : 'bg-zinc-100 text-zinc-900'}`}>
      <div className="px-3 pt-2 pb-1.5 border-b border-white/10">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <Briefcase className="w-4 h-4 text-emerald-400" />
            <span className="text-sm font-black tracking-tight">Empregos & Cidade</span>
          </div>
          {currentJob && (
            <span
              className="text-[9px] font-black px-1.5 py-0.5 rounded uppercase text-white"
              style={{ backgroundColor: currentJob.uniformHex }}
            >
              {currentJob.emoji} {currentJob.title.split(' ')[0]}
            </span>
          )}
        </div>
        <div className="grid grid-cols-4 gap-1 mt-2">
          {(
            [
              { id: 'shift', label: 'Turno', icon: Play },
              { id: 'catalog', label: 'Vagas', icon: Briefcase },
              { id: 'cases', label: 'Inquéritos', icon: ShieldCheck },
              { id: 'history', label: 'Histórico', icon: History },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`py-1 rounded-lg text-[9px] font-bold flex flex-col items-center gap-0.5 transition ${
                  active ? 'bg-emerald-500 text-black' : dark ? 'bg-white/10 text-white/75' : 'bg-zinc-200 text-zinc-700'
                }`}
              >
                <Icon className="w-3 h-3" />
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-2.5 space-y-2">
        {tab === 'shift' && (
          <>
            {!currentJob || !currentStats ? (
              <div className={`p-3 rounded-xl border text-center space-y-2 ${bgCard}`}>
                <Briefcase className="w-7 h-7 mx-auto text-emerald-400 opacity-80" />
                <div className="text-xs font-bold">Você está sem emprego ativo</div>
                <p className={`text-[10px] ${mutedTxt}`}>
                  Escolha entre 16 profissões com uniforme, veículo, tarefas e salário real.
                </p>
                <button
                  type="button"
                  onClick={() => setTab('catalog')}
                  className="px-3 py-1.5 rounded-lg bg-emerald-500 text-black text-[11px] font-black"
                >
                  Ver 16 Vagas
                </button>
              </div>
            ) : (
              <>
                <div className={`p-2.5 rounded-xl border space-y-1.5 ${bgCard}`}>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-xs font-black">
                        {currentJob.emoji} {currentJob.title}
                      </div>
                      <div className={`text-[9.5px] ${mutedTxt}`}>{currentJob.locationName}</div>
                    </div>
                    <button
                      type="button"
                      onClick={onQuitJob}
                      className="px-1.5 py-1 rounded bg-red-600/85 text-white text-[9px] font-bold flex items-center gap-0.5"
                    >
                      <LogOut className="w-2.5 h-2.5" /> Sair
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-1 text-[9.5px]">
                    <div className="p-1.5 rounded bg-black/20">
                      <div className={mutedTxt}>Uniforme</div>
                      <div className="font-semibold leading-tight">{currentJob.uniformLabel}</div>
                    </div>
                    <div className="p-1.5 rounded bg-black/20">
                      <div className={mutedTxt}>Equipamento</div>
                      <div className="font-semibold leading-tight">{currentJob.toolOrVehicle}</div>
                    </div>
                  </div>
                  <div className="flex items-center justify-between text-[10px] pt-1">
                    <span className="font-bold text-emerald-400">Nível {currentStats.level} ({currentStats.xp} XP)</span>
                    <span className="flex items-center gap-0.5 font-bold text-amber-400">
                      <Star className="w-3 h-3 fill-amber-400" /> {currentStats.reputation.toFixed(1)}
                    </span>
                    <span className={mutedTxt}>{currentStats.completedTasks} tarefas</span>
                  </div>
                </div>

                {activeTask ? (
                  <div className={`p-2.5 rounded-xl border space-y-2 ${bgCard}`}>
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-black text-amber-400 uppercase">Tarefa em andamento</span>
                      <span className="text-[10px] font-black text-emerald-400">+R$ {activeTask.payBRL}</span>
                    </div>
                    <div className="text-xs font-bold leading-snug">{activeTask.title}</div>
                    <div className={`text-[10px] leading-snug ${mutedTxt}`}>
                      {activeTask.detail} ({activeTask.destination})
                    </div>
                    <div className="h-2 rounded-full bg-black/35 overflow-hidden">
                      <div
                        className={`h-full transition-all duration-300 ${
                          activeTask.status === 'ready_to_claim' ? 'bg-emerald-400' : 'bg-sky-400'
                        }`}
                        style={{
                          width: `${Math.min(100, (activeTask.progressSec / activeTask.durationSec) * 100)}%`,
                        }}
                      />
                    </div>
                    {activeTask.status === 'ready_to_claim' ? (
                      <button
                        type="button"
                        onClick={onClaimTask}
                        className="w-full py-1.5 rounded-lg bg-emerald-500 text-black text-xs font-black flex items-center justify-center gap-1"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" /> Receber R$ {activeTask.payBRL}
                      </button>
                    ) : (
                      <div className={`text-[10px] text-center ${mutedTxt}`}>
                        Executando serviço... {Math.ceil(activeTask.durationSec - activeTask.progressSec)}s restantes
                      </div>
                    )}
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => onStartTask(generateShiftTask(currentJob.id, currentStats.level))}
                    className="w-full py-2.5 rounded-xl bg-emerald-500 text-black text-xs font-black flex items-center justify-center gap-1.5"
                  >
                    <Play className="w-3.5 h-3.5 fill-black" /> Iniciar Próxima Tarefa
                  </button>
                )}

                {jobsState.history.length > 0 && (
                  <div className={`p-2 rounded-xl border space-y-1 ${bgCard}`}>
                    <div className="text-[10px] font-black uppercase opacity-75">Últimos Pagamentos</div>
                    {jobsState.history.slice(0, 4).map((h) => (
                      <div key={h.id} className="flex items-center justify-between text-[9.5px]">
                        <span className="truncate pr-2">{h.taskTitle}</span>
                        <span className="text-emerald-400 font-bold shrink-0">+R$ {h.payBRL}</span>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </>
        )}

        {tab === 'catalog' && (
          <>
            <div className="flex gap-1 overflow-x-auto pb-1">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCatFilter(cat)}
                  className={`px-2 py-0.5 rounded-full text-[9px] font-bold shrink-0 ${
                    catFilter === cat ? 'bg-emerald-500 text-black' : dark ? 'bg-white/10 text-white/80' : 'bg-zinc-200 text-zinc-700'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
            <div className="space-y-1.5">
              {filteredJobs.map((job) => {
                const isCurrent = jobsState.currentJobId === job.id;
                return (
                  <div key={job.id} className={`p-2 rounded-xl border flex items-center gap-2 ${bgCard}`}>
                    <div
                      className="w-8 h-8 rounded-lg flex items-center justify-center text-base shrink-0"
                      style={{ backgroundColor: job.uniformHex }}
                    >
                      {job.emoji}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-[11px] font-black truncate">{job.title}</div>
                      <div className={`text-[9px] truncate ${mutedTxt}`}>
                        {job.locationName} • {job.schedule}
                      </div>
                      <div className="text-[9px] font-bold text-emerald-400">Base R$ {job.basePayBRL}+ / tarefa</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onHireJob(job.id);
                        setTab('shift');
                      }}
                      className={`px-2 py-1 rounded-lg text-[9.5px] font-black shrink-0 ${
                        isCurrent ? 'bg-sky-500 text-black' : 'bg-emerald-500 text-black'
                      }`}
                    >
                      {isCurrent ? 'Ativo' : 'Assumir'}
                    </button>
                  </div>
                );
              })}
            </div>
          </>
        )}

        {tab === 'cases' && (
          <div className="space-y-1.5">
            {policeCases.length === 0 ? (
              <div className={`p-3 rounded-xl border text-center text-[10px] ${bgCard} ${mutedTxt}`}>
                <FileText className="w-6 h-6 mx-auto mb-1 opacity-60" />
                Nenhum inquérito policial aberto até o momento.
              </div>
            ) : (
              policeCases.slice(0, 10).map((cf) => (
                <div key={cf.caseNumber} className={`p-2 rounded-xl border space-y-1 ${bgCard}`}>
                  <div className="flex items-center justify-between text-[10px]">
                    <span className="font-black text-sky-400">{cf.caseNumber}</span>
                    <span className="uppercase font-bold text-[8.5px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300">
                      {cf.suspectStatus === 'identified'
                        ? 'Suspeito identificado'
                        : cf.suspectStatus === 'description_only'
                          ? 'Características'
                          : 'Desconhecido'}
                    </span>
                  </div>
                  <div className="text-[10.5px] font-bold">{cf.streetName} • {cf.kind}</div>
                  <div className={`text-[9px] ${mutedTxt}`}>
                    Equipe: {cf.assignedTeam} • Vítimas: {cf.victimNames.length || 1}
                  </div>
                  <div className="text-[9px] space-y-0.5">
                    {cf.evidence.length === 0 ? (
                      <div className="opacity-60">Nenhuma evidência material anexada ainda.</div>
                    ) : (
                      cf.evidence.slice(0, 3).map((e) => (
                        <div key={e.id} className="leading-tight">
                          • {e.description} <span className={mutedTxt}>({e.source})</span>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {tab === 'history' && (
          <div className="space-y-1.5">
            {cityHistory.length === 0 ? (
              <div className={`p-3 rounded-xl border text-center text-[10px] ${bgCard} ${mutedTxt}`}>
                <History className="w-6 h-6 mx-auto mb-1 opacity-60" />
                O histórico da cidade ainda não possui ocorrências registradas.
              </div>
            ) : (
              cityHistory.slice(0, 12).map((h) => (
                <div key={h.incidentId} className={`p-2 rounded-xl border space-y-1 ${bgCard}`}>
                  <div className="flex items-center justify-between text-[9.5px]">
                    <span className="font-black text-emerald-400">Dia {h.dayNumber} • {h.streetName}</span>
                    <span className={mutedTxt}>{h.caseNumber}</span>
                  </div>
                  <div className="text-[10px] font-bold uppercase">
                    {h.kind} ({h.victimCount} vítima{h.victimCount > 1 ? 's' : ''})
                  </div>
                  <div className={`text-[9px] leading-snug ${mutedTxt}`}>{h.confirmedFacts.join(' ')}</div>
                  <div className="text-[8.5px] text-amber-300/90 leading-snug">{h.unknownFacts[0]}</div>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
}
