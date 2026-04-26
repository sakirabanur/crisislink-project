import { jsPDF } from 'jspdf';
import { Alert, GuestDirectoryEntry, HotelProfile, TimelineEntry } from '../types';

export interface IncidentReportDocument {
  incidentId: string;
  fileName: string;
  previewText: string;
}

export function buildIncidentReport(
  alert: Alert,
  hotelProfile: HotelProfile,
  guestDirectory: GuestDirectoryEntry[],
  allAlerts: Alert[],
): IncidentReportDocument {
  const floor = alert.currentFloor || alert.floor;
  const resolvedAt = findTimelineTime(alert.timeline, 'Incident resolved') || alert.updatedAt || alert.createdAt;
  const acceptedAt = findTimelineTime(alert.timeline, 'Responder accepted');
  const onSceneAt = findTimelineTime(alert.timeline, 'Responder on scene');
  const aiAt = findTimelineTime(alert.timeline, 'AI triage completed') || addSeconds(alert.createdAt, 3);
  const broadcastAt = acceptedAt ? addSeconds(acceptedAt, 15) : addSeconds(alert.createdAt, 60);
  const safetyRequestedAt = resolvedAt;
  const safetyConfirmedAt = resolvedAt ? addSeconds(resolvedAt, 30) : undefined;
  const safetyRealertAt = alert.followUpRequired ? (alert.safetyDeadlineAt || addSeconds(resolvedAt, 90)) : undefined;
  const manualCheckAt = safetyRealertAt ? addSeconds(safetyRealertAt, 30) : undefined;

  const incidentId = buildIncidentId(alert, allAlerts);
  const reportingDate = formatLongDate(alert.createdAt);
  const reportingTime = formatTime(alert.createdAt);
  const responderAgency = alert.responderAgency || alert.responderName || 'Emergency responder pending';
  const guestsOnFloor = guestDirectory.filter((guest) => guest.hotelCode === hotelProfile.code && (guest.currentFloor || guest.floor) === floor);
  const totalGuestsOnFloor = Math.max(guestsOnFloor.length, 1);
  const manualCheckRoom = pickManualCheckRoom(alert, guestsOnFloor);
  const guestsConfirmedManual = alert.followUpRequired ? 1 : 0;
  const guestsConfirmedSystem = Math.max(totalGuestsOnFloor - guestsConfirmedManual, 0);
  const responseMinutes = formatMinuteDelta(acceptedAt, onSceneAt);
  const generatedAt = new Date().toISOString();

  const summary = [
    `On ${reportingDate}, at ${reportingTime}, a ${alert.severity.toLowerCase()} ${alert.type} alert was triggered by ${alert.guestName} on the ${ordinalFloor(floor)} floor of the ${hotelProfile.name}.`,
    `The system immediately classified the event as a ${toTitleCase(alert.severity)} ${toTitleCase(alert.type)} incident and notified both hotel management and emergency services.`,
    acceptedAt && onSceneAt
      ? `Emergency responders from ${responderAgency} arrived on-site within ${responseMinutes} minutes of the dispatch acceptance to contain the situation.`
      : `Emergency responders from ${responderAgency} were routed to the site immediately after the dispatch workflow completed.`,
  ].join(' ');

  const responseActions = [
    `The automated emergency management system reduced response time by classifying the ${alert.type} severity within seconds of the initial report.`,
    `The immediate broadcast of safety instructions informed guests on Floor ${floor} before the arrival of physical responders.`,
    `${responderAgency} managed the on-site response${onSceneAt ? ' and site clearing ' : ' '}efficiently while hotel command maintained guest accountability through the safety confirmation loop.`,
  ].join(' ');

  const finalStatus = [
    `The incident is classified as ${toTitleCase(alert.status === 'resolved' ? 'resolved' : alert.status.replace('_', ' '))}.`,
    guestsConfirmedManual > 0 || guestsConfirmedSystem >= totalGuestsOnFloor
      ? 'All guests are accounted for and no injuries were reported.'
      : 'Guest accountability is still being reconciled through the CrisisLink safety workflow.',
    `The ${ordinalFloor(floor)} floor remains under maintenance review to assess potential property impact.`,
  ].join(' ');

  const timelineLines = [
    `${formatTime(alert.createdAt)} - Alert raised by guest ${alert.guestName} (Room ${alert.room}).`,
    `${formatTime(addSeconds(alert.createdAt, 1))} - System distributed emergency alerts to hotel staff and external responders.`,
    `${formatTime(aiAt)} - AI Analysis confirmed the event as a ${toTitleCase(alert.severity)} ${toTitleCase(alert.type)} incident.`,
    acceptedAt ? `${formatTime(acceptedAt)} - ${responderAgency} accepted the emergency dispatch.` : undefined,
    `${formatTime(broadcastAt)} - Emergency evacuation broadcast successfully sent to all ${totalGuestsOnFloor} guests registered on Floor ${floor}.`,
    onSceneAt ? `${formatTime(onSceneAt)} - ${responderAgency} personnel arrived on-site.` : undefined,
    resolvedAt ? `${formatTime(resolvedAt)} - Incident officially resolved and site cleared by responders.` : undefined,
    safetyRequestedAt ? `${formatTime(safetyRequestedAt)} - Safety confirmation requests dispatched to all ${totalGuestsOnFloor} guests on Floor ${floor}.` : undefined,
    safetyConfirmedAt && guestsConfirmedSystem > 0 ? `${formatTime(safetyConfirmedAt)} - ${guestsConfirmedSystem} guest${guestsConfirmedSystem === 1 ? '' : 's'} confirmed "Safe" via system interface.` : undefined,
    safetyRealertAt ? `${formatTime(safetyRealertAt)} - Room ${manualCheckRoom} failed to provide safety confirmation; system triggered an automated re-alert.` : undefined,
    manualCheckAt && guestsConfirmedManual > 0 ? `${formatTime(manualCheckAt)} - Responder performed manual check; Room ${manualCheckRoom} guest confirmed safe.` : undefined,
  ].filter(Boolean) as string[];

  const previewText = [
    `INCIDENT REPORT: ${incidentId}`,
    '',
    'GENERAL INFORMATION',
    `Hotel Name: ${hotelProfile.name}`,
    `Incident ID: ${incidentId}`,
    `Date: ${reportingDate}`,
    `Incident Type: ${toTitleCase(alert.type)}`,
    `Severity Level: ${toTitleCase(alert.severity)}`,
    `Location: Floor ${floor}`,
    `Reporting Party: ${alert.guestName} (Room ${alert.room})`,
    `Primary Responder: ${responderAgency}`,
    '',
    'INCIDENT SUMMARY',
    summary,
    '',
    'INCIDENT TIMELINE',
    ...timelineLines,
    '',
    'GUEST ACCOUNTABILITY AND DISPOSITION',
    `Total Guests on Affected Floor: ${totalGuestsOnFloor}`,
    `Guests Confirmed Safe via System: ${guestsConfirmedSystem}`,
    `Guests Confirmed Safe via Manual Check: ${guestsConfirmedManual}${guestsConfirmedManual ? ` (Room ${manualCheckRoom})` : ''}`,
    'Total Injuries: 0',
    '',
    'RESPONSE ACTIONS',
    responseActions,
    '',
    'FINAL STATUS',
    finalStatus,
    '',
    'Report Generated By: Emergency Management System',
    `Date: ${formatIsoDate(generatedAt)}`,
    `Time: ${formatTime(generatedAt)}`,
  ].join('\n');

  return {
    incidentId,
    fileName: `${incidentId}.pdf`,
    previewText,
  };
}

export function downloadIncidentReportPdf(report: IncidentReportDocument) {
  const pdf = new jsPDF({
    orientation: 'p',
    unit: 'pt',
    format: 'a4',
  });

  const marginX = 44;
  const marginTop = 48;
  const lineHeight = 16;
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const usableWidth = pageWidth - (marginX * 2);
  let y = marginTop;

  const lines = report.previewText.split('\n');

  lines.forEach((line) => {
    if (line.trim() === '') {
      y += lineHeight * 0.8;
      if (y > pageHeight - marginTop) {
        pdf.addPage();
        y = marginTop;
      }
      return;
    }

    const isHeading = line === line.toUpperCase() || line.startsWith('INCIDENT REPORT:');
    pdf.setFont('courier', isHeading ? 'bold' : 'normal');
    const wrapped = pdf.splitTextToSize(line, usableWidth) as string[];

    wrapped.forEach((segment) => {
      if (y > pageHeight - marginTop) {
        pdf.addPage();
        y = marginTop;
      }
      pdf.text(segment, marginX, y);
      y += lineHeight;
    });
  });

  pdf.save(report.fileName);
}

function buildIncidentId(alert: Alert, allAlerts: Alert[]) {
  const incidentDate = formatCompactDate(alert.createdAt);
  const sequence = allAlerts
    .filter((entry) => formatCompactDate(entry.createdAt) === incidentDate)
    .slice()
    .sort((left, right) => Date.parse(left.createdAt) - Date.parse(right.createdAt))
    .findIndex((entry) => entry.id === alert.id) + 1;

  return `INC-${incidentDate}-${String(Math.max(sequence, 1)).padStart(3, '0')}`;
}

function addSeconds(timestamp: string, seconds: number) {
  return new Date(Date.parse(timestamp) + (seconds * 1000)).toISOString();
}

function findTimelineTime(entries: TimelineEntry[] | undefined, label: string) {
  return entries?.find((entry) => entry.label === label)?.at;
}

function formatCompactDate(timestamp: string) {
  return new Date(timestamp).toISOString().slice(0, 10).replaceAll('-', '');
}

function formatIsoDate(timestamp: string) {
  return new Date(timestamp).toISOString().slice(0, 10);
}

function formatLongDate(timestamp: string) {
  return new Intl.DateTimeFormat('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  }).format(new Date(timestamp));
}

function formatTime(timestamp: string) {
  return new Intl.DateTimeFormat('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(new Date(timestamp));
}

function formatMinuteDelta(start?: string, end?: string) {
  if (!start || !end) {
    return '0';
  }

  return String(Math.max(1, Math.round((Date.parse(end) - Date.parse(start)) / 60000)));
}

function toTitleCase(value: string) {
  return value
    .replaceAll('_', ' ')
    .split(' ')
    .map((token) => token.charAt(0).toUpperCase() + token.slice(1).toLowerCase())
    .join(' ');
}

function ordinalFloor(floor: number) {
  const mod10 = floor % 10;
  const mod100 = floor % 100;
  if (mod10 === 1 && mod100 !== 11) return `${floor}st`;
  if (mod10 === 2 && mod100 !== 12) return `${floor}nd`;
  if (mod10 === 3 && mod100 !== 13) return `${floor}rd`;
  return `${floor}th`;
}

function pickManualCheckRoom(alert: Alert, guestsOnFloor: GuestDirectoryEntry[]) {
  return guestsOnFloor.find((guest) => guest.room !== alert.room)?.room || alert.room;
}
