import { StyleSheet } from "react-native";

export const styles = StyleSheet.create({
    content: {
        padding: 16,
        paddingBottom: 40,
        gap: 12,
        flexGrow: 1,
        width: '100%',
        maxWidth: 1280,
        alignSelf: 'center',
    },
    // Grade em telas largas: o espaço entre colunas vem do padding das células,
    // para que a largura máxima de cada uma (100% / colunas) feche a conta.
    row: {
        marginHorizontal: -6,
    },
    cell: {
        flex: 1,
        paddingHorizontal: 6,
    },
    card: {
        borderRadius: 20,
    },
    cardHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: 4,
    },
    cardValue: {
        fontWeight: 'bold',
        fontVariant: ['tabular-nums'],
    },
    divider: {
        marginVertical: 8,
    },
    emptyContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        padding: 24,
        gap: 12,
    },
    emptyMessage: {
        textAlign: 'center',
    },
    newSimulationButton: {
        marginTop: 8,
        borderRadius: 12,
    },
});
