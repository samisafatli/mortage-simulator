import { StyleSheet } from "react-native";

export const styles = StyleSheet.create({
    content: {
        padding: 16,
        paddingBottom: 40,
    },
    header: {
        gap: 16,
    },
    wideLayout: {
        flex: 1,
        flexDirection: 'row',
        width: '100%',
        maxWidth: 1280,
        alignSelf: 'center',
        gap: 40,
        paddingHorizontal: 24,
    },
    sidePanel: {
        width: 420,
        flexGrow: 0,
        flexShrink: 0,
    },
    sidePanelContent: {
        paddingVertical: 16,
        // Afasta os cards da barra de rolagem do painel.
        paddingRight: 12,
        paddingBottom: 40,
        gap: 16,
    },
    wideSchedule: {
        flex: 1,
    },
    wideScheduleContent: {
        paddingBottom: 40,
    },
    card: {
        borderRadius: 20,
    },
    heroCard: {
        paddingVertical: 8,
    },
    heroLabel: {
        marginBottom: 4,
    },
    heroValue: {
        fontWeight: 'bold',
        fontVariant: ['tabular-nums'],
    },
    heroFooter: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginTop: 12,
        gap: 8,
    },
    cardTitle: {
        marginBottom: 8,
    },
    divider: {
        marginVertical: 8,
    },
    comparisonRow: {
        flexDirection: 'row',
        gap: 12,
    },
    comparisonColumn: {
        flex: 1,
        padding: 12,
        borderRadius: 12,
        borderWidth: 1,
        gap: 2,
    },
    comparisonNote: {
        marginTop: 12,
    },
    scheduleSection: {
        marginTop: 24,
    },
    scheduleTitleRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 8,
        marginBottom: 12,
    },
    scheduleTitleText: {
        flexShrink: 1,
        gap: 2,
    },
    fab: {
        position: 'absolute',
        right: 16,
        bottom: 24,
    },
    tableFooter: {
        height: 12,
        borderBottomLeftRadius: 12,
        borderBottomRightRadius: 12,
        marginBottom: 20,
    },
    button: {
        borderRadius: 12,
    },
    buttonContent: {
        paddingVertical: 6,
    },
    centered: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        padding: 24,
        gap: 16,
    },
    extraNote: {
        marginBottom: 8,
    },
    costsNote: {
        marginTop: 8,
    },
});
