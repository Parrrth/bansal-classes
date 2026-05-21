// components/pdf/FeeReceiptDocument.tsx
// @react-pdf/renderer receipt — used ONLY inside a Node.js API route, never imported client-side
import React from 'react'
import {
  Document, Page, Text, View, StyleSheet, Image
} from '@react-pdf/renderer'

const styles = StyleSheet.create({
  page: { fontFamily: 'Helvetica', fontSize: 10, padding: 40, color: '#1a1a2e' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 24, borderBottomWidth: 2, borderBottomColor: '#1d4ed8', paddingBottom: 16 },
  logoBox: { width: 56, height: 56, borderRadius: 8, backgroundColor: '#eff6ff', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  logo: { width: 56, height: 56, objectFit: 'contain' },
  instituteName: { fontSize: 18, fontFamily: 'Helvetica-Bold', color: '#1d4ed8', marginBottom: 2 },
  instituteTagline: { fontSize: 9, color: '#64748b' },
  receiptMeta: { alignItems: 'flex-end' },
  receiptTitle: { fontSize: 14, fontFamily: 'Helvetica-Bold', color: '#1d4ed8', marginBottom: 4 },
  receiptNo: { fontSize: 10, color: '#334155', marginBottom: 2 },
  receiptDate: { fontSize: 9, color: '#64748b' },
  section: { marginBottom: 16 },
  sectionTitle: { fontSize: 9, fontFamily: 'Helvetica-Bold', color: '#94a3b8', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 8, paddingBottom: 4, borderBottomWidth: 1, borderBottomColor: '#e2e8f0' },
  row: { flexDirection: 'row', marginBottom: 5 },
  label: { width: '40%', fontSize: 9, color: '#64748b' },
  value: { flex: 1, fontSize: 9, fontFamily: 'Helvetica-Bold', color: '#1e293b' },
  table: { borderWidth: 1, borderColor: '#e2e8f0', borderRadius: 4, overflow: 'hidden', marginBottom: 16 },
  tableHeader: { flexDirection: 'row', backgroundColor: '#1d4ed8', padding: '8 12' },
  tableHeaderCell: { fontSize: 9, fontFamily: 'Helvetica-Bold', color: '#ffffff', flex: 1 },
  tableRow: { flexDirection: 'row', padding: '7 12', borderTopWidth: 1, borderTopColor: '#e2e8f0' },
  tableCell: { fontSize: 9, color: '#1e293b', flex: 1 },
  tableCellRight: { fontSize: 9, color: '#1e293b', textAlign: 'right', flex: 1 },
  summaryBox: { backgroundColor: '#f0f9ff', borderWidth: 1, borderColor: '#bae6fd', borderRadius: 4, padding: '10 16', marginBottom: 16 },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 },
  summaryLabel: { fontSize: 9, color: '#0369a1' },
  summaryValue: { fontSize: 9, fontFamily: 'Helvetica-Bold', color: '#0369a1' },
  summaryTotal: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 6, paddingTop: 6, borderTopWidth: 1, borderTopColor: '#bae6fd' },
  summaryTotalLabel: { fontSize: 11, fontFamily: 'Helvetica-Bold', color: '#0c4a6e' },
  summaryTotalValue: { fontSize: 11, fontFamily: 'Helvetica-Bold', color: '#0c4a6e' },
  signatureSection: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 24, marginBottom: 16 },
  signatureBox: { width: '45%' },
  signatureLine: { borderBottomWidth: 1, borderBottomColor: '#94a3b8', marginBottom: 4 },
  signatureLabel: { fontSize: 8, color: '#94a3b8', textAlign: 'center' },
  footer: { position: 'absolute', bottom: 24, left: 40, right: 40, borderTopWidth: 1, borderTopColor: '#e2e8f0', paddingTop: 8, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  footerText: { fontSize: 8, color: '#94a3b8' },
  footerBrand: { fontSize: 8, color: '#1d4ed8' },
  statusBadge: { fontSize: 8, fontFamily: 'Helvetica-Bold', color: '#16a34a', backgroundColor: '#dcfce7', padding: '2 6', borderRadius: 3 },
})

export type FeeReceiptData = {
  receiptNumber: string
  generatedAt: string
  instituteName: string
  instituteAddress?: string
  institutePhone?: string
  instituteEmail?: string
  logoUrl?: string
  studentName: string
  studentCode?: string
  batchName?: string
  className?: string
  feeLabel: string
  installmentNo: number
  dueDate: string
  paidAt: string
  amount: number
  paymentMethod?: string
  notes?: string
  totalFees: number
  totalPaid: number
  balanceDue: number
  currencySymbol: string
}

function fmt(sym: string, amt: number) {
  return `${sym}${amt.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`
}

export default function FeeReceiptDocument({ data }: { data: FeeReceiptData }) {
  const d = data
  return (
    <Document title={`Fee Receipt - ${d.studentName} - ${d.receiptNumber}`} author={d.instituteName}>
      <Page size="A4" style={styles.page}>

        {/* Header */}
        <View style={styles.header}>
          <View style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start' }}>
            <View style={styles.logoBox}>
              {d.logoUrl
                ? <Image src={d.logoUrl} style={styles.logo} />
                : <Text style={{ fontSize: 20, color: '#1d4ed8' }}>🎓</Text>}
            </View>
            <View>
              <Text style={styles.instituteName}>{d.instituteName}</Text>
              {d.instituteAddress && <Text style={styles.instituteTagline}>{d.instituteAddress}</Text>}
              {d.institutePhone && <Text style={styles.instituteTagline}>📞 {d.institutePhone}</Text>}
              {d.instituteEmail && <Text style={styles.instituteTagline}>✉ {d.instituteEmail}</Text>}
            </View>
          </View>
          <View style={styles.receiptMeta}>
            <Text style={styles.receiptTitle}>FEE RECEIPT</Text>
            <Text style={styles.receiptNo}>Receipt #: {d.receiptNumber}</Text>
            <Text style={styles.receiptDate}>Generated: {d.generatedAt}</Text>
          </View>
        </View>

        {/* Student Details */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Student Information</Text>
          <View style={{ flexDirection: 'row' }}>
            <View style={{ flex: 1 }}>
              <View style={styles.row}><Text style={styles.label}>Student Name</Text><Text style={styles.value}>{d.studentName}</Text></View>
              {d.studentCode && <View style={styles.row}><Text style={styles.label}>Student Code</Text><Text style={styles.value}>{d.studentCode}</Text></View>}
            </View>
            <View style={{ flex: 1 }}>
              {d.batchName && <View style={styles.row}><Text style={styles.label}>Batch</Text><Text style={styles.value}>{d.batchName}</Text></View>}
              {d.className && <View style={styles.row}><Text style={styles.label}>Class</Text><Text style={styles.value}>{d.className}</Text></View>}
            </View>
          </View>
        </View>

        {/* Payment Details Table */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Payment Details</Text>
          <View style={styles.table}>
            <View style={styles.tableHeader}>
              <Text style={[styles.tableHeaderCell, { flex: 2 }]}>Description</Text>
              <Text style={styles.tableHeaderCell}>Inst. No</Text>
              <Text style={styles.tableHeaderCell}>Due Date</Text>
              <Text style={styles.tableHeaderCell}>Paid Date</Text>
              <Text style={[styles.tableHeaderCell, { textAlign: 'right' }]}>Amount</Text>
            </View>
            <View style={styles.tableRow}>
              <Text style={[styles.tableCell, { flex: 2 }]}>{d.feeLabel}</Text>
              <Text style={styles.tableCell}>{d.installmentNo}</Text>
              <Text style={styles.tableCell}>{d.dueDate}</Text>
              <Text style={styles.tableCell}>{d.paidAt}</Text>
              <Text style={[styles.tableCellRight]}>{fmt(d.currencySymbol, d.amount)}</Text>
            </View>
          </View>
        </View>

        {/* Payment Method & Notes */}
        {(d.paymentMethod || d.notes) && (
          <View style={styles.section}>
            {d.paymentMethod && (
              <View style={styles.row}><Text style={styles.label}>Payment Method</Text><Text style={styles.value}>{d.paymentMethod}</Text></View>
            )}
            {d.notes && (
              <View style={styles.row}><Text style={styles.label}>Notes</Text><Text style={styles.value}>{d.notes}</Text></View>
            )}
          </View>
        )}

        {/* Summary */}
        <View style={styles.summaryBox}>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Total Course Fees</Text>
            <Text style={styles.summaryValue}>{fmt(d.currencySymbol, d.totalFees)}</Text>
          </View>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Amount Paid (This Receipt)</Text>
            <Text style={styles.summaryValue}>{fmt(d.currencySymbol, d.amount)}</Text>
          </View>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Total Paid to Date</Text>
            <Text style={styles.summaryValue}>{fmt(d.currencySymbol, d.totalPaid)}</Text>
          </View>
          <View style={styles.summaryTotal}>
            <Text style={styles.summaryTotalLabel}>Balance Remaining</Text>
            <Text style={styles.summaryTotalValue}>{fmt(d.currencySymbol, d.balanceDue)}</Text>
          </View>
        </View>

        {/* Status */}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 16 }}>
          <Text style={{ fontSize: 9, color: '#334155' }}>Payment Status:</Text>
          <Text style={styles.statusBadge}>✓ PAID</Text>
        </View>

        {/* Signature */}
        <View style={styles.signatureSection}>
          <View style={styles.signatureBox}>
            <View style={[styles.signatureLine, { marginBottom: 40 }]} />
            <View style={styles.signatureLine} />
            <Text style={styles.signatureLabel}>Authorised Signatory</Text>
          </View>
          <View style={styles.signatureBox}>
            <View style={[styles.signatureLine, { marginBottom: 40 }]} />
            <View style={styles.signatureLine} />
            <Text style={styles.signatureLabel}>Student / Parent Signature</Text>
          </View>
        </View>

        {/* Footer */}
        <View style={styles.footer} fixed>
          <Text style={styles.footerText}>This is a computer-generated receipt. No physical signature required.</Text>
          <Text style={styles.footerBrand}>Generated by Bansal Classes</Text>
        </View>

      </Page>
    </Document>
  )
}
