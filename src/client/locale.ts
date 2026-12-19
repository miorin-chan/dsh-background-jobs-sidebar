import type {} from '@deepseek-ai/dsh-client-ui-slots'

export const NS = 'dsh-background-jobs-sidebar'

export const LABELS = {
  en: {
    loading: 'Loading background jobs…',
    heading: 'Background jobs', kindTag: 'Job', unavailable: 'Job list unavailable',
    running: 'Running', stopping: 'Stopping', unowned: 'Shared job',
    hubRequiredTitle: 'Requires Activity hub',
    hubRequiredHint: 'Enable Activity hub (@miorin/dsh-activity-hub) or install List Modular Improvement Plan to show background jobs in the sidebar.',
  },
  zh: {
    loading: '正在获取后台任务…',
    heading: '后台任务', kindTag: '后台', unavailable: '暂时无法读取后台任务',
    running: '运行中', stopping: '正在停止', unowned: '共享任务',
    hubRequiredTitle: '需要启用「侧栏中控台」',
    hubRequiredHint: '启用「侧栏中控台」（@miorin/dsh-activity-hub）或安装「列表模块化改良计划」即可在侧栏统一查看后台任务。',
  },
  ja: {
    loading: 'バックグラウンドタスクを読み込み中…',
    heading: 'バックグラウンドタスク', kindTag: 'ジョブ', unavailable: 'タスク一覧を取得できません',
    running: '実行中', stopping: '停止中', unowned: '共有タスク',
    hubRequiredTitle: 'アクティビティハブが必要です',
    hubRequiredHint: 'バックグラウンドタスクをサイドバーに表示するにはアクティビティハブ（@miorin/dsh-activity-hub）を有効にしてください。',
  },
  de: {
    loading: 'Hintergrundaufgaben werden geladen…',
    heading: 'Hintergrundaufgaben', kindTag: 'Job', unavailable: 'Aufgabenliste nicht verfügbar',
    running: 'Läuft', stopping: 'Wird gestoppt', unowned: 'Geteilte Aufgabe',
    hubRequiredTitle: 'Aktivitätszentrale erforderlich',
    hubRequiredHint: 'Aktiviere Aktivitätszentrale (@miorin/dsh-activity-hub), um Hintergrundaufgaben in der Seitenleiste anzuzeigen.',
  },
  es: {
    loading: 'Cargando tareas en segundo plano…',
    heading: 'Tareas en segundo plano', kindTag: 'Tarea', unavailable: 'Lista de tareas no disponible',
    running: 'En ejecución', stopping: 'Deteniendo', unowned: 'Tarea compartida',
    hubRequiredTitle: 'Requiere Centro de actividad',
    hubRequiredHint: 'Activa Centro de actividad (@miorin/dsh-activity-hub) para mostrar las tareas en segundo plano en la barra lateral.',
  },
  fr: {
    loading: 'Chargement des tâches en arrière-plan…',
    heading: 'Tâches en arrière-plan', kindTag: 'Tâche', unavailable: 'Liste des tâches indisponible',
    running: 'En cours', stopping: 'Arrêt en cours', unowned: 'Tâche partagée',
    hubRequiredTitle: 'Centre d’activité requis',
    hubRequiredHint: 'Activez Centre d’activité (@miorin/dsh-activity-hub) pour afficher les tâches en arrière-plan dans la barre latérale.',
  },
  pt: {
    loading: 'Carregando tarefas em segundo plano…',
    heading: 'Tarefas em segundo plano', kindTag: 'Tarefa', unavailable: 'Lista de tarefas indisponível',
    running: 'Em execução', stopping: 'Interrompendo', unowned: 'Tarefa compartilhada',
    hubRequiredTitle: 'Requer Central de atividades',
    hubRequiredHint: 'Ative Central de atividades (@miorin/dsh-activity-hub) para exibir tarefas em segundo plano na barra lateral.',
  },
  ru: {
    loading: 'Загрузка фоновых задач…',
    heading: 'Фоновые задачи', kindTag: 'Задача', unavailable: 'Список задач недоступен',
    running: 'Выполняется', stopping: 'Останавливается', unowned: 'Общая задача',
    hubRequiredTitle: 'Требуется Центр активности',
    hubRequiredHint: 'Включите Центр активности (@miorin/dsh-activity-hub), чтобы видеть фоновые задачи в боковой панели.',
  },
} as const

declare module '@deepseek-ai/dsh-client-ui-slots' {
  interface LocaleNamespaceMap {
    [NS]: keyof typeof LABELS.en
  }
}
