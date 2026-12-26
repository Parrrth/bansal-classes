// components/pdf/FeeReceiptDocument.tsx
// Professional fee receipt for coaching institutes (Allen / FIITJEE / Akash style)
// ONLY imported inside Node.js API routes — never used client-side.
// All branding (colour, name, address, currency) comes from tenant_settings — nothing is hardcoded.
import React from 'react'
import {
  Document, Page, Text, View, StyleSheet, Image, Canvas,
} from '@react-pdf/renderer'

// ─── Helpers ────────────────────────────────────────────────────────────────

function fmt(sym: string, amt: number) {
  return `${sym}${amt.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

const ONES = ['','One','Two','Three','Four','Five','Six','Seven','Eight','Nine',
  'Ten','Eleven','Twelve','Thirteen','Fourteen','Fifteen','Sixteen','Seventeen',
  'Eighteen','Nineteen']
const TENS = ['','','Twenty','Thirty','Forty','Fifty','Sixty','Seventy','Eighty','Ninety']

function toWordsUnder1000(n: number): string {
  if (n === 0) return ''
  if (n < 20) return ONES[n]
  if (n < 100) return TENS[Math.floor(n / 10)] + (n % 10 !== 0 ? ' ' + ONES[n % 10] : '')
  return ONES[Math.floor(n / 100)] + ' Hundred' + (n % 100 !== 0 ? ' ' + toWordsUnder1000(n % 100) : '')
}

function amountInWords(amount: number, currencyName = 'Rupees'): string {
  const n = Math.floor(amount)
  if (n === 0) return `${currencyName} Zero Only`
  const crore = Math.floor(n / 10_000_000)
  const lakh  = Math.floor((n % 10_000_000) / 100_000)
  const thou  = Math.floor((n % 100_000) / 1_000)
  const rest  = n % 1_000
  let words = ''
  if (crore) words += toWordsUnder1000(crore) + ' Crore '
  if (lakh)  words += toWordsUnder1000(lakh)  + ' Lakh '
  if (thou)  words += toWordsUnder1000(thou)  + ' Thousand '
  if (rest)  words += toWordsUnder1000(rest)
  return `${currencyName} ${words.trim()} Only`
}

// ─── Types ───────────────────────────────────────────────────────────────────

export type FeeReceiptData = {
  receiptNumber:    string
  generatedAt:      string
  // Branding — all from tenant_settings
  instituteName:    string
  instituteAddress?: string
  institutePhone?:  string
  instituteEmail?:  string
  logoBuffer?:      Buffer | null   // pre-fetched logo bytes (avoids CORS hang)
  primaryColor?:    string          // e.g. '#1d4ed8' — from tenant_settings.primary_color
  currencySymbol:   string          // e.g. '₹'
  currencyName?:    string          // e.g. 'Rupees', 'Dollars'
  // Student
  studentName:      string
  studentCode?:     string
  batchName?:       string
  className?:       string
  // Installment
  feeLabel:         string
  installmentNo:    number
  dueDate:          string
  paidAt:           string
  amount:           number
  paymentMethod?:   string
  notes?:           string
  // Totals
  totalFees:        number
  totalPaid:        number
  balanceDue:       number
}

// ─── Styles ──────────────────────────────────────────────────────────────────

function makeStyles(primary: string) {
  return StyleSheet.create({
    page: {
      fontFamily: 'Helvetica',
      fontSize: 9,
      color: '#1a1a2e',
      backgroundColor: '#ffffff',
      paddingBottom: 80,
    },

    // ── Header bar ──
    headerBar: {
      backgroundColor: primary,
      paddingHorizontal: 36,
      paddingTop: 24,
      paddingBottom: 20,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    logoBox: {
      width: 56,
      height: 56,
      borderRadius: 6,
      backgroundColor: 'rgba(255,255,255,0.15)',
      alignItems: 'center',
      justifyContent: 'center',
      overflow: 'hidden',
      marginRight: 14,
    },
    logoImg: { width: 52, height: 52, objectFit: 'contain' },
    instituteBlock: { flex: 1 },
    instituteName: {
      fontSize: 17,
      fontFamily: 'Helvetica-Bold',
      color: '#ffffff',
      marginBottom: 2,
    },
    instituteDetail: { fontSize: 8, color: 'rgba(255,255,255,0.82)', marginBottom: 1.5 },
    stampBlock: { alignItems: 'flex-end' },
    stampTitle: {
      fontSize: 11,
      fontFamily: 'Helvetica-Bold',
      color: '#ffffff',
      letterSpacing: 2,
      marginBottom: 3,
    },
    stampSub: { fontSize: 7.5, color: 'rgba(255,255,255,0.75)', textAlign: 'right' },

    // ── Divider strip ──
    strip: { height: 4, backgroundColor: primary, opacity: 0.18 },

    body: { paddingHorizontal: 36, paddingTop: 20 },

    // ── Receipt meta row ──
    metaRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'flex-start',
      marginBottom: 16,
      paddingBottom: 14,
      borderBottomWidth: 1,
      borderBottomColor: '#e2e8f0',
    },
    metaBox: { flex: 1 },
    metaLabel: { fontSize: 7.5, color: '#94a3b8', fontFamily: 'Helvetica-Bold', textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 3 },
    metaValue: { fontSize: 10, fontFamily: 'Helvetica-Bold', color: '#1e293b' },
    metaValueSm: { fontSize: 8.5, color: '#334155', marginTop: 1 },

    // ── Section heading ──
    sectionHeading: {
      fontSize: 7.5,
      fontFamily: 'Helvetica-Bold',
      color: primary,
      textTransform: 'uppercase',
      letterSpacing: 1,
      marginBottom: 8,
      paddingBottom: 4,
      borderBottomWidth: 1,
      borderBottomColor: '#e2e8f0',
    },

    // ── Student info box ──
    infoBox: {
      borderWidth: 1,
      borderColor: '#e2e8f0',
      borderRadius: 6,
      marginBottom: 16,
      overflow: 'hidden',
    },
    infoBoxHeader: {
      backgroundColor: '#f8fafc',
      paddingHorizontal: 14,
      paddingVertical: 7,
      borderBottomWidth: 1,
      borderBottomColor: '#e2e8f0',
    },
    infoBoxHeaderText: {
      fontSize: 8,
      fontFamily: 'Helvetica-Bold',
      color: '#475569',
      textTransform: 'uppercase',
      letterSpacing: 0.8,
    },
    infoBoxBody: {
      flexDirection: 'row',
      paddingHorizontal: 14,
      paddingVertical: 10,
    },
    infoCol: { flex: 1 },
    infoRow: { flexDirection: 'row', marginBottom: 5 },
    infoLabel: { width: '42%', fontSize: 8, color: '#64748b' },
    infoValue: { flex: 1, fontSize: 8, fontFamily: 'Helvetica-Bold', color: '#1e293b' },

    // ── Payment table ──
    table: {
      borderWidth: 1,
      borderColor: '#e2e8f0',
      borderRadius: 6,
      overflow: 'hidden',
      marginBottom: 14,
    },
    tableHead: {
      flexDirection: 'row',
      backgroundColor: primary,
      paddingHorizontal: 10,
      paddingVertical: 7,
    },
    th: { fontSize: 8, fontFamily: 'Helvetica-Bold', color: '#ffffff', flex: 1 },
    thRight: { fontSize: 8, fontFamily: 'Helvetica-Bold', color: '#ffffff', flex: 1, textAlign: 'right' },
    tableRow: {
      flexDirection: 'row',
      paddingHorizontal: 10,
      paddingVertical: 8,
      borderTopWidth: 1,
      borderTopColor: '#f1f5f9',
    },
    td: { fontSize: 8.5, color: '#1e293b', flex: 1 },
    tdRight: { fontSize: 8.5, color: '#1e293b', flex: 1, textAlign: 'right', fontFamily: 'Helvetica-Bold' },

    // ── Amount in words ──
    wordsBox: {
      backgroundColor: '#f0fdf4',
      borderWidth: 1,
      borderColor: '#bbf7d0',
      borderRadius: 5,
      paddingHorizontal: 12,
      paddingVertical: 7,
      marginBottom: 14,
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 6,
    },
    wordsLabel: { fontSize: 7.5, color: '#16a34a', fontFamily: 'Helvetica-Bold', marginRight: 4 },
    wordsText: { fontSize: 8, color: '#14532d', flex: 1, fontFamily: 'Helvetica-Bold' },

    // ── Summary ──
    summaryBox: {
      borderWidth: 1,
      borderColor: '#e2e8f0',
      borderRadius: 6,
      overflow: 'hidden',
      marginBottom: 14,
    },
    summaryHead: {
      backgroundColor: '#f8fafc',
      paddingHorizontal: 14,
      paddingVertical: 6,
      borderBottomWidth: 1,
      borderBottomColor: '#e2e8f0',
    },
    summaryHeadText: { fontSize: 7.5, color: '#475569', fontFamily: 'Helvetica-Bold', textTransform: 'uppercase', letterSpacing: 0.8 },
    summaryBody: { paddingHorizontal: 14, paddingVertical: 10 },
    summaryRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 5 },
    summaryLabel: { fontSize: 8.5, color: '#475569' },
    summaryValue: { fontSize: 8.5, color: '#1e293b', fontFamily: 'Helvetica-Bold' },
    summaryDivider: { borderTopWidth: 1, borderTopColor: '#e2e8f0', marginVertical: 6 },
    summaryTotalRow: { flexDirection: 'row', justifyContent: 'space-between' },
    summaryTotalLabel: { fontSize: 11, fontFamily: 'Helvetica-Bold', color: '#1e293b' },
    summaryTotalValue: { fontSize: 11, fontFamily: 'Helvetica-Bold', color: primary },

    // ── Payment method / notes ──
    pillRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 14 },
    pill: {
      fontSize: 8,
      fontFamily: 'Helvetica-Bold',
      color: '#16a34a',
      backgroundColor: '#dcfce7',
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: 20,
    },
    pillLabel: { fontSize: 8, color: '#64748b' },
    notesText: { fontSize: 8, color: '#64748b', fontStyle: 'italic', marginBottom: 14 },

    // ── QR placeholder ──
    qrSection: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 16,
      marginBottom: 16,
    },
    qrBox: {
      width: 52,
      height: 52,
      borderWidth: 1,
      borderColor: '#cbd5e1',
      borderRadius: 4,
      alignItems: 'center',
      justifyContent: 'center',
    },
    qrLabel: { fontSize: 6.5, color: '#94a3b8', textAlign: 'center' },
    qrReceiptText: { fontSize: 6, color: '#94a3b8', textAlign: 'center', marginTop: 2 },

    // ── Signatures ──
    sigSection: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      marginBottom: 20,
    },
    sigBox: { width: '44%' },
    sigLine: { borderBottomWidth: 1, borderBottomColor: '#94a3b8', marginBottom: 4, height: 28 },
    sigLabel: { fontSize: 7.5, color: '#94a3b8', textAlign: 'center' },

    // ── Stub ──
    stubDivider: {
      borderTopWidth: 1,
      borderTopColor: '#cbd5e1',
      borderTopStyle: 'dashed',
      marginHorizontal: 36,
      marginBottom: 10,
    },
    stubRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      paddingHorizontal: 36,
      marginBottom: 4,
    },
    stubText: { fontSize: 7.5, color: '#64748b' },
    stubBold: { fontSize: 7.5, fontFamily: 'Helvetica-Bold', color: '#1e293b' },

    // ── Footer ──
    footer: {
      position: 'absolute',
      bottom: 18,
      left: 36,
      right: 36,
      borderTopWidth: 1,
      borderTopColor: '#e2e8f0',
      paddingTop: 7,
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    footerText: { fontSize: 7.5, color: '#94a3b8' },
    footerRight: { fontSize: 7.5, color: primary },
  })
}

// ─── Component ───────────────────────────────────────────────────────────────

export default function FeeReceiptDocument({ data }: { data: FeeReceiptData }) {
  const d = data
  const primary = d.primaryColor ?? '#1d4ed8'
  const S = makeStyles(primary)
  const words = amountInWords(d.amount, d.currencyName ?? 'Rupees')

  return (
    <Document
      title={`Fee Receipt — ${d.studentName} — ${d.receiptNumber}`}
      author={d.instituteName}
      subject="Fee Payment Receipt"
      keywords="fee receipt coaching institute"
    >
      <Page size="A4" style={S.page}>

        {/* ── Branded header bar ── */}
        <View style={S.headerBar}>
          {/* Logo */}
          <View style={S.logoBox}>
            {d.logoBuffer
              ? <Image src={d.logoBuffer} style={S.logoImg} />
              : <Text style={{ fontSize: 22, color: '#ffffff' }}>{d.instituteName.charAt(0)}</Text>
            }
          </View>

          {/* Institute info */}
          <View style={S.instituteBlock}>
            <Text style={S.instituteName}>{d.instituteName}</Text>
            {d.instituteAddress && <Text style={S.instituteDetail}>{d.instituteAddress}</Text>}
            {d.institutePhone  && <Text style={S.instituteDetail}>Ph: {d.institutePhone}</Text>}
            {d.instituteEmail  && <Text style={S.instituteDetail}>{d.instituteEmail}</Text>}
          </View>

          {/* Receipt stamp */}
          <View style={S.stampBlock}>
            <Text style={S.stampTitle}>FEE RECEIPT</Text>
            <Text style={S.stampSub}>ORIGINAL</Text>
            <Text style={[S.stampSub, { marginTop: 4 }]}>{d.receiptNumber}</Text>
          </View>
        </View>

        {/* thin accent strip */}
        <View style={S.strip} />

        <View style={S.body}>

          {/* ── Receipt meta ── */}
          <View style={S.metaRow}>
            <View style={S.metaBox}>
              <Text style={S.metaLabel}>Receipt No.</Text>
              <Text style={S.metaValue}>{d.receiptNumber}</Text>
            </View>
            <View style={S.metaBox}>
              <Text style={S.metaLabel}>Date Issued</Text>
              <Text style={S.metaValue}>{d.generatedAt}</Text>
            </View>
            <View style={S.metaBox}>
              <Text style={S.metaLabel}>Academic Year</Text>
              <Text style={S.metaValue}>{new Date().getFullYear()}-{new Date().getFullYear() + 1}</Text>
            </View>
            <View style={[S.metaBox, { alignItems: 'flex-end' }]}>
              <Text style={S.metaLabel}>Status</Text>
              <Text style={[S.metaValue, { color: '#16a34a' }]}>PAID</Text>
            </View>
          </View>

          {/* ── Student Information ── */}
          <View style={S.infoBox}>
            <View style={S.infoBoxHeader}>
              <Text style={S.infoBoxHeaderText}>Student Information</Text>
            </View>
            <View style={S.infoBoxBody}>
              <View style={S.infoCol}>
                <View style={S.infoRow}>
                  <Text style={S.infoLabel}>Student Name</Text>
                  <Text style={S.infoValue}>{d.studentName}</Text>
                </View>
                {d.studentCode && (
                  <View style={S.infoRow}>
                    <Text style={S.infoLabel}>Student Code</Text>
                    <Text style={S.infoValue}>{d.studentCode}</Text>
                  </View>
                )}
                {d.batchName && (
                  <View style={S.infoRow}>
                    <Text style={S.infoLabel}>Batch</Text>
                    <Text style={S.infoValue}>{d.batchName}</Text>
                  </View>
                )}
              </View>
              <View style={S.infoCol}>
                {d.className && (
                  <View style={S.infoRow}>
                    <Text style={S.infoLabel}>Class</Text>
                    <Text style={S.infoValue}>{d.className}</Text>
                  </View>
                )}
                <View style={S.infoRow}>
                  <Text style={S.infoLabel}>Payment Date</Text>
                  <Text style={S.infoValue}>{d.paidAt}</Text>
                </View>
                {d.paymentMethod && (
                  <View style={S.infoRow}>
                    <Text style={S.infoLabel}>Mode</Text>
                    <Text style={S.infoValue}>{d.paymentMethod}</Text>
                  </View>
                )}
              </View>
            </View>
          </View>

          {/* ── Payment Details Table ── */}
          <Text style={S.sectionHeading}>Payment Details</Text>
          <View style={S.table}>
            <View style={S.tableHead}>
              <Text style={[S.th, { flex: 3 }]}>Description</Text>
              <Text style={S.th}>Inst. #</Text>
              <Text style={S.th}>Due Date</Text>
              <Text style={S.thRight}>Amount</Text>
            </View>
            <View style={S.tableRow}>
              <Text style={[S.td, { flex: 3 }]}>{d.feeLabel}</Text>
              <Text style={S.td}>{d.installmentNo}</Text>
              <Text style={S.td}>{d.dueDate}</Text>
              <Text style={S.tdRight}>{fmt(d.currencySymbol, d.amount)}</Text>
            </View>
          </View>

          {/* ── Amount in words ── */}
          <View style={S.wordsBox}>
            <Text style={S.wordsLabel}>Amount in Words:</Text>
            <Text style={S.wordsText}>{words}</Text>
          </View>

          {/* ── Notes ── */}
          {d.notes && (
            <Text style={S.notesText}>Note: {d.notes}</Text>
          )}

          {/* ── Fee Summary ── */}
          <View style={S.summaryBox}>
            <View style={S.summaryHead}>
              <Text style={S.summaryHeadText}>Fee Summary</Text>
            </View>
            <View style={S.summaryBody}>
              <View style={S.summaryRow}>
                <Text style={S.summaryLabel}>Total Course Fees</Text>
                <Text style={S.summaryValue}>{fmt(d.currencySymbol, d.totalFees)}</Text>
              </View>
              <View style={S.summaryRow}>
                <Text style={S.summaryLabel}>Previously Paid</Text>
                <Text style={S.summaryValue}>{fmt(d.currencySymbol, d.totalPaid - d.amount)}</Text>
              </View>
              <View style={S.summaryRow}>
                <Text style={S.summaryLabel}>This Payment</Text>
                <Text style={S.summaryValue}>{fmt(d.currencySymbol, d.amount)}</Text>
              </View>
              <View style={S.summaryDivider} />
              <View style={S.summaryTotalRow}>
                <Text style={S.summaryTotalLabel}>Balance Remaining</Text>
                <Text style={S.summaryTotalValue}>{fmt(d.currencySymbol, d.balanceDue)}</Text>
              </View>
            </View>
          </View>

          {/* ── QR placeholder + Signatures ── */}
          <View style={S.qrSection}>
            <View>
              <View style={S.qrBox}>
                <Text style={S.qrLabel}>Scan to{"\n"}Verify</Text>
              </View>
              <Text style={S.qrReceiptText}>{d.receiptNumber}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <View style={S.sigSection}>
                <View style={S.sigBox}>
                  <View style={S.sigLine} />
                  <Text style={S.sigLabel}>Authorised Signatory</Text>
                </View>
                <View style={S.sigBox}>
                  <View style={S.sigLine} />
                  <Text style={S.sigLabel}>Student / Parent</Text>
                </View>
              </View>
              <Text style={{ fontSize: 7, color: '#94a3b8', textAlign: 'center', marginTop: -10 }}>
                This is a computer-generated receipt.
              </Text>
            </View>
          </View>

        </View>

        {/* ── Perforated stub ── */}
        <View style={S.stubDivider} />
        <View style={S.stubRow}>
          <Text style={S.stubText}>Receipt No: <Text style={S.stubBold}>{d.receiptNumber}</Text></Text>
          <Text style={S.stubText}>Student: <Text style={S.stubBold}>{d.studentName}</Text></Text>
          <Text style={S.stubText}>Amount: <Text style={S.stubBold}>{fmt(d.currencySymbol, d.amount)}</Text></Text>
          <Text style={S.stubText}>Date: <Text style={S.stubBold}>{d.paidAt}</Text></Text>
        </View>

        {/* ── Footer ── */}
        <View style={S.footer} fixed>
          <Text style={S.footerText}>{d.instituteName} · {d.instituteAddress ?? ''}</Text>
          <Text style={S.footerRight}>{d.receiptNumber}</Text>
        </View>

      </Page>
    </Document>
  )
}
