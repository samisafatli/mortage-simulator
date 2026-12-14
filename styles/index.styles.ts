import { StyleSheet } from "react-native";

export const styles = StyleSheet.create({
  topBar: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    paddingHorizontal: 8,
    paddingTop: 4,
  },
  container: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 20,
    gap: 16,
    width: '100%',
    maxWidth: 960,
    alignSelf: 'center',
  },
  cards: {
    gap: 16,
  },
  cardsWide: {
    flexDirection: 'row',
    alignItems: 'stretch',
  },
  cardWide: {
    flex: 1,
  },
  hero: {
    alignItems: 'center',
    marginBottom: 24,
    gap: 8,
  },
  logo: {
    width: 88,
    height: 88,
    marginBottom: 8,
  },
  title: {
    textAlign: 'center',
    fontWeight: 'bold',
  },
  subtitle: {
    textAlign: 'center',
    maxWidth: 420,
  },
  card: {
    borderRadius: 20,
  },
  disclaimer: {
    textAlign: 'center',
    marginTop: 8,
  },
});
