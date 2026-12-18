import type {} from '@deepseek-ai/dsh-client-ui-slots'
import { withKnobsLabels } from '@miorin/dsh-plugin-knobs-ui'

export const NS = 'dsh-background-jobs-sidebar'

export const LABELS = withKnobsLabels({
  en: {
    heading: 'Background jobs', loading: 'Connecting…', unavailable: 'Job list unavailable',
    running: 'Running', stopping: 'Stopping', unowned: 'Shared job',
    expandByDefault: 'Expand by default',
    expandByDefaultHint: 'Takes effect the next time you open or reload the page.',
  },
  zh: {
    heading: '后台任务', loading: '正在连接…', unavailable: '暂时无法读取任务',
    running: '运行中', stopping: '正在停止', unowned: '共享任务',
    expandByDefault: '默认展开',
    expandByDefaultHint: '下次打开或刷新页面时生效。',
  },
  ja: {
    heading: 'バックグラウンドタスク', loading: '接続中…', unavailable: 'タスク一覧を取得できません',
    running: '実行中', stopping: '停止中', unowned: '共有タスク',
    expandByDefault: '既定で展開',
    expandByDefaultHint: '次にページを開くか再読み込みしたときに反映されます。',
  },
  de: {
    heading: 'Hintergrundaufgaben', loading: 'Verbindung wird hergestellt…', unavailable: 'Aufgabenliste nicht verfügbar',
    running: 'Läuft', stopping: 'Wird gestoppt', unowned: 'Geteilte Aufgabe',
    expandByDefault: 'Standardmäßig ausklappen',
    expandByDefaultHint: 'Gilt, wenn du die Seite das nächste Mal öffnest oder neu lädst.',
  },
  es: {
    heading: 'Tareas en segundo plano', loading: 'Conectando…', unavailable: 'Lista de tareas no disponible',
    running: 'En ejecución', stopping: 'Deteniendo', unowned: 'Tarea compartida',
    expandByDefault: 'Expandir de forma predeterminada',
    expandByDefaultHint: 'Se aplicará la próxima vez que abras o recargues la página.',
  },
  fr: {
    heading: 'Tâches en arrière-plan', loading: 'Connexion…', unavailable: 'Liste des tâches indisponible',
    running: 'En cours', stopping: 'Arrêt en cours', unowned: 'Tâche partagée',
    expandByDefault: 'Déplier par défaut',
    expandByDefaultHint: 'S’applique à la prochaine ouverture ou actualisation de la page.',
  },
  pt: {
    heading: 'Tarefas em segundo plano', loading: 'Conectando…', unavailable: 'Lista de tarefas indisponível',
    running: 'Em execução', stopping: 'Interrompendo', unowned: 'Tarefa compartilhada',
    expandByDefault: 'Expandir por padrão',
    expandByDefaultHint: 'Entra em vigor na próxima vez que você abrir ou recarregar a página.',
  },
  ru: {
    heading: 'Фоновые задачи', loading: 'Подключение…', unavailable: 'Список задач недоступен',
    running: 'Выполняется', stopping: 'Останавливается', unowned: 'Общая задача',
    expandByDefault: 'Разворачивать по умолчанию',
    expandByDefaultHint: 'Вступит в силу при следующем открытии или обновлении страницы.',
  },
})

declare module '@deepseek-ai/dsh-client-ui-slots' {
  interface LocaleNamespaceMap {
    [NS]: keyof typeof LABELS.en
  }
}
