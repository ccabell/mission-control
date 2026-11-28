import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { BriefingBarWidget } from './widgets/briefing-bar-widget'
import { MetricCardsWidget } from './widgets/metric-cards-widget'
import { FleetStatusWidget } from './widgets/fleet-status-widget'
import { QuickActionsWidget } from './widgets/quick-actions-widget'
import { ActivityTimelineWidget } from './widgets/activity-timeline-widget'
import { TaskPipelineWidget } from './widgets/task-pipeline-widget'
import type { DashboardData } from './widget-primitives'

afterEach(cleanup)
const fixture = () => ({
  isLocal:true, sessions:[], agents:[{name:'registered'}], tasks:[], logs:[],
  claudeLocalSessions:[], codexLocalSessions:[], hermesLocalSessions:[],
  claudeActive:0, codexActive:0, hermesActive:0, activeSessions:0,
  runningTasks:0, reviewCount:2, doneCount:2, inboxCount:0, assignedCount:0,
  backlogCount:2, errorCount:0, memPct:30, diskPct:40, systemLoad:40,
  connection:{isConnected:false}, navigateToPanel:vi.fn(),
  claudeStats:{total_sessions:2196,total_input_tokens:1234567,total_output_tokens:123,total_estimated_cost:30784.73},
  mergedRecentLogs:[{id:'1',source:'codex-local',message:'Active session: synthetic',level:'info',timestamp:Date.now()}],
} as unknown as DashboardData)

describe('A360 observation overview', () => {
  it('never turns missing activity or historical usage into active-agent or billing figures', () => {
    const data=fixture()
    render(<><BriefingBarWidget data={data}/><MetricCardsWidget data={data}/><FleetStatusWidget data={data}/></>)
    expect(screen.getByText('Agent activity unknown')).toBeInTheDocument()
    expect(screen.queryByText(/0 active/)).not.toBeInTheDocument()
    expect(screen.queryByText(/30784/)).not.toBeInTheDocument()
    expect(screen.queryByText(/2196/)).not.toBeInTheDocument()
    expect(screen.getByText('No billing feed connected')).toBeInTheDocument()
    expect(screen.getByText('Hosting Server Load')).toBeInTheDocument()
  })
  it('offers working observation navigation instead of suggesting idle agents or dispatch', () => {
    const data=fixture()
    render(<QuickActionsWidget data={data}/>)
    expect(screen.queryByText('Dispatch a Task')).not.toBeInTheDocument()
    expect(screen.queryByText('Agents are idle')).not.toBeInTheDocument()
    fireEvent.click(screen.getByText('Saved Chats'))
    expect(data.navigateToPanel).toHaveBeenLastCalledWith('chat')
    fireEvent.click(screen.getByText('Relay Activity'))
    expect(data.navigateToPanel).toHaveBeenLastCalledWith('activity')
  })
  it('distinguishes saved chat updates and stored task records from live evidence', () => {
    const data=fixture()
    render(<><ActivityTimelineWidget data={data}/><TaskPipelineWidget data={data}/></>)
    expect(screen.getByText('Saved chat updates')).toBeInTheDocument()
    expect(screen.getByText('Saved')).toBeInTheDocument()
    expect(screen.queryByText('Live')).not.toBeInTheDocument()
    expect(screen.getByText('Builderz Task Records')).toBeInTheDocument()
    expect(screen.getByText(/not live Jira or verified agent progress/)).toBeInTheDocument()
  })
})
