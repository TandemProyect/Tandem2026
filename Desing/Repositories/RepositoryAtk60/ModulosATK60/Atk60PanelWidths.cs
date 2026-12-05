using System;
using System.Collections.Generic;

namespace Desing.Repositories.RepositoryAtk60.ModulosATK60
{
    /// <summary>
    /// Anchos de los paneles de pie que cubren un módulo, de mayor a menor.
    /// Con el 0,75 regulable se usa el reparto de siempre. Sin él, la combinación
    /// exacta con menos paneles y, a igualdad, con menos 0,30:
    /// 1,05 = 0,60 + 0,45 (no 0,75 + 0,30) y 1,65 = 0,60 + 0,60 + 0,45.
    /// </summary>
    internal static class Atk60PanelWidths
    {
        private static readonly int[] With750 = { 900, 750, 600, 450, 300 };
        private static readonly int[] Without750 = { 900, 600, 450, 300 };

        internal static List<int> Decompose(int lengthMm, bool useAdjustable750)
        {
            if (useAdjustable750)
            {
                return Greedy(lengthMm, With750);
            }

            return BestExact(lengthMm, Without750) ?? Greedy(lengthMm, Without750);
        }

        private static List<int> Greedy(int lengthMm, int[] options)
        {
            var columns = new List<int>();
            var remaining = Math.Max(0, lengthMm);
            for (var i = 0; i < options.Length && remaining >= 299; i++)
            {
                while (remaining >= options[i])
                {
                    var left = remaining - options[i];
                    // 1,05 no es un 0,90 con un hueco de 0,15: es 0,75 + 0,30.
                    if (left != 0 && left < 300)
                    {
                        break;
                    }

                    columns.Add(options[i]);
                    remaining -= options[i];
                }
            }

            return columns;
        }

        /// <summary>Recorre las cantidades de cada ancho (de mayor a menor); null si no hay suma exacta.</summary>
        private static List<int> BestExact(int lengthMm, int[] sizes)
        {
            if (lengthMm < sizes[sizes.Length - 1])
            {
                return null;
            }

            var counts = new int[sizes.Length];
            int[] best = null;
            Search(sizes, 0, lengthMm, counts, ref best);
            if (best == null)
            {
                return null;
            }

            var columns = new List<int>();
            for (var i = 0; i < sizes.Length; i++)
            {
                for (var k = 0; k < best[i]; k++)
                {
                    columns.Add(sizes[i]);
                }
            }

            return columns;
        }

        private static void Search(int[] sizes, int index, int left, int[] counts, ref int[] best)
        {
            if (index == sizes.Length - 1)
            {
                if (left % sizes[index] != 0)
                {
                    return;
                }

                counts[index] = left / sizes[index];
                if (best == null || IsBetter(counts, best))
                {
                    best = (int[])counts.Clone();
                }

                counts[index] = 0;
                return;
            }

            // Primero las cantidades mayores: a igualdad gana el reparto con paneles más grandes.
            for (var n = left / sizes[index]; n >= 0; n--)
            {
                counts[index] = n;
                Search(sizes, index + 1, left - (n * sizes[index]), counts, ref best);
            }

            counts[index] = 0;
        }

        private static bool IsBetter(int[] candidate, int[] best)
        {
            var candidateTotal = Total(candidate);
            var bestTotal = Total(best);
            if (candidateTotal != bestTotal)
            {
                return candidateTotal < bestTotal;
            }

            var last = candidate.Length - 1;
            return candidate[last] < best[last];
        }

        private static int Total(int[] counts)
        {
            var total = 0;
            for (var i = 0; i < counts.Length; i++)
            {
                total += counts[i];
            }

            return total;
        }
    }
}
