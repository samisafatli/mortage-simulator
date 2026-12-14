import { StyleSheet } from "react-native";

export const styles = StyleSheet.create({
    container: {
        padding: 20,
        paddingBottom: 40,
        width: '100%',
        maxWidth: 1100,
        alignSelf: 'center',
    },
    columns: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: 32,
    },
    column: {
        flex: 1,
        minWidth: 0,
    },
    sectionTitle: {
        marginBottom: 8,
    },
    systemDescription: {
        marginTop: 8,
        marginBottom: 20,
    },
    field: {
        marginBottom: 4,
    },
    costsCard: {
        marginTop: 8,
        marginBottom: 12,
        borderRadius: 16,
    },
    costsHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
    },
    costsHeaderText: {
        flex: 1,
    },
    costsFields: {
        marginTop: 16,
    },
    costsNote: {
        marginBottom: 12,
    },
    extraItem: {
        marginTop: 12,
        paddingTop: 12,
        borderTopWidth: StyleSheet.hairlineWidth,
    },
    extraRow: {
        flexDirection: 'row',
        gap: 8,
    },
    extraAmount: {
        flex: 3,
    },
    extraMonth: {
        flex: 2,
    },
    extraItemHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        marginTop: 8,
    },
    extraFrequency: {
        flex: 1,
    },
    extraAdd: {
        marginTop: 8,
        alignSelf: 'flex-start',
    },
    financedCard: {
        marginTop: 8,
        marginBottom: 20,
        borderRadius: 16,
    },
    financedRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
    },
    button: {
        borderRadius: 12,
    },
    buttonContent: {
        paddingVertical: 8,
    },
});
